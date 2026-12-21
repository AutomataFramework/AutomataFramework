import { parseJson, type Path, type Problem } from '@automataframework/core'
import { z } from 'zod'
import { nearestPalette3D, palette3D } from '../palette/palette.ts'
import { type Base3D, baseSchema3D, controls, controlLimits3D, neutrals } from './controls.ts'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'Use a lowercase name starting with a letter.')
const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'Write the colour as #rrggbb.')
const share = z.number().min(0).max(1)
const landmark = z.enum(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01'])
const section = z.strictObject({ landmark, ease: z.number().nonnegative() })
const sections = z
  .array(section)
  .min(3)
  .superRefine((items, context) => {
    let previous = -1
    for (const [index, item] of items.entries()) {
      const order = landmark.options.indexOf(item.landmark)
      if (
        order <= previous ||
        (index === 0 && order !== 0) ||
        (index === items.length - 1 && item.landmark !== 'neck_01')
      )
        context.addIssue({
          code: 'custom',
          path: [index, 'landmark'],
          message: 'Start at pelvis, go up the spine in order and end at neck_01.',
        })
      previous = order
    }
  })
const garment = z.strictObject({
  id,
  closure: z.enum(['open', 'zip']),
  pattern: z.enum(['solid', 'stripe', 'sash']),
  hem: z.number().nonnegative(),
  thickness: z.number().positive(),
  sleeve: share,
  sections,
  fabric: z.strictObject({ shell: colour, lining: colour, trim: colour, legs: colour, shoes: colour }),
})
const point = z.tuple([z.number(), z.number(), z.number()])
const piece = z.strictObject({ guide: z.tuple([point, point, point, point]), width: z.number().positive() })
const hair = z.strictObject({
  id,
  part: z.number().min(-1).max(1),
  taper: share,
  locks: z.int().positive(),
  guide: z.array(z.tuple([share, z.number().nonnegative(), z.number().nonnegative()])).min(2),
  pieces: z.array(piece).optional(),
  base: colour,
  highlight: colour,
})

export const appearanceSchema3D = z
  .strictObject({
    format: z.literal(1),
    id,
    kind: z.literal('appearance3D'),
    base: baseSchema3D,
    seed: z.int(),
    skin: z.union([z.literal('source'), colour]),
    colours: z.enum(['custom', 'automata']).default('custom'),
    ...controls,
    garment,
    hair,
  })
  .superRefine((recipe, context) => {
    if (recipe.colours !== 'automata') return
    function check(hex: string, ...path: string[]) {
      if (colour.safeParse(hex).success && !palette3D.includes(hex.toLowerCase()))
        context.addIssue({
          code: 'custom',
          path,
          message: `${hex} is outside Resurrect 64. The nearest colour is ${nearestPalette3D(hex)}.`,
        })
    }
    if (recipe.skin !== 'source') check(recipe.skin, 'skin')
    for (const [name, hex] of Object.entries(recipe.garment.fabric)) check(hex, 'garment', 'fabric', name)
    check(recipe.hair.base, 'hair', 'base')
    check(recipe.hair.highlight, 'hair', 'highlight')
  })
export const appearanceKinds3D = { appearance3D: appearanceSchema3D }
export type Appearance3D = z.output<typeof appearanceSchema3D>

export function defaultAppearance3D(base: Base3D): Appearance3D {
  const limits = controlLimits3D(base)
  return appearance3D({
    format: 1,
    kind: 'appearance3D',
    id: 'keeper',
    base,
    seed: 1,
    skin: 'source',
    body: neutrals(limits.body),
    face: neutrals(limits.face),
    garment: {
      id: 'signal',
      closure: 'zip',
      pattern: 'stripe',
      hem: 0.03,
      thickness: 0.006,
      sleeve: 0.67,
      sections: [
        { landmark: 'pelvis', ease: 0.015 },
        { landmark: 'spine_04', ease: 0.025 },
        { landmark: 'neck_01', ease: 0.01 },
      ],
      fabric: { shell: '#484a77', lining: '#ffffff', trim: '#f9c22b', legs: '#313638', shoes: '#2e222f' },
    },
    hair: {
      id: 'crest',
      part: -0.35,
      taper: 0.4,
      locks: 9,
      guide: [
        [0, 1, 0.35],
        [0.6, 1.2, 0.68],
        [1, 1.1, 0.75],
      ],
      base: '#45293f',
      highlight: '#966c6c',
    },
  })
}

type Finding = Problem & { path: Path }
type Validation = { ok: true; value: Appearance3D } | { ok: false; problems: Finding[] }

export function validateAppearance3D(input: unknown, file = 'appearance3D.json'): Validation {
  const parsed = typeof input === 'string' ? parseJson(input) : { ok: true as const, value: input, lineOf: () => 1 }
  if (!parsed.ok)
    return {
      ok: false,
      problems: [{ file, path: [], line: parsed.line, message: parsed.message, fix: 'Check the JSON here.' }],
    }
  const result = appearanceSchema3D.safeParse(parsed.value, { reportInput: true })
  if (result.success) return { ok: true, value: result.data }
  const problems: Finding[] = []
  const { lineOf } = parsed
  function report(path: Path, message: string, fix = '') {
    const name = path.join('.') || 'recipe'
    problems.push({ file, path, line: lineOf(path), message: `"${name}" ${message}`, fix })
  }
  for (const issue of result.error.issues) {
    const path = issue.path as Path
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) report([...path, key], 'is an unknown field.', 'Remove it.')
    } else if (issue.input === undefined && issue.code !== 'custom') report(path, 'is missing.', 'Add it.')
    else if (issue.code === 'invalid_union') report(path, 'must be source or a colour written as #rrggbb.')
    else if (issue.code === 'too_small' || issue.code === 'too_big') {
      const small = issue.code === 'too_small'
      const bound = small ? issue.minimum : issue.maximum
      const words = issue.inclusive ? (small ? 'at least' : 'at most') : small ? 'more than' : 'less than'
      report(path, issue.origin === 'array' ? `needs ${words} ${bound} items.` : `must be ${words} ${bound}.`)
    } else if (issue.code === 'invalid_value') report(path, 'must be ' + issue.values.join(' or ') + '.')
    else if (issue.code === 'invalid_type') report(path, `needs a value of type ${issue.expected}.`)
    else report(path, issue.message)
  }
  return { ok: false, problems }
}

export function appearance3D(data: z.input<typeof appearanceSchema3D>): Appearance3D {
  const result = validateAppearance3D(data)
  if (result.ok) return result.value
  throw Object.assign(new Error(result.problems.map(({ message }) => message).join('\n')), {
    problems: result.problems,
  })
}
