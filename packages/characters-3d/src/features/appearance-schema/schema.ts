import { parseJson, type Path, type Problem } from '@automataframework/core'
import { z } from 'zod'
import { type Base3D, baseSchema3D, controls, controlLimits3D, neutrals } from './controls.ts'
import { id, colour, outfit } from '../outfit-schema/schema.ts'
export { colour }
const share = z.number().min(0).max(1)
const point = z.tuple([z.number(), z.number(), z.number()])
const piece = z.strictObject({ guide: z.tuple([point, point, point, point]), width: z.number().positive() })
const hair = z.strictObject({
  id,
  part: z.number().min(-1).max(1),
  taper: share,
  locks: z.int().positive(),
  guide: z.array(z.tuple([share, z.number().nonnegative(), z.number().nonnegative()])).min(2),
  pieces: z.array(piece).optional(),
  lift: z.number().min(0).max(0.6).optional(),
  wave: share.optional(),
  flick: z.number().min(-0.5).max(0.5).optional(),
  sweep: share.optional(),
  shag: share.optional(),
  base: colour,
  highlight: colour,
})

const fields = z.strictObject({
  format: z.literal(2),
  id,
  kind: z.literal('appearance3D'),
  base: baseSchema3D,
  seed: z.int(),
  skin: z.union([z.literal('source'), colour]),
  colours: z
    .union([
      z.enum(['custom', 'resurrect64']),
      z.literal('automata').transform(() => 'resurrect64' as const),
      z.strictObject({ palette: z.string().min(1) }),
    ])
    .default('custom'),
  ...controls,
  outfit,
  hair,
})
export const recipeSchema3D = z
  .custom<z.input<typeof fields>>(
    (value) => !(value && typeof value === 'object' && 'format' in value && value.format === 1),
    { path: ['format'], message: 'Use format 2 and replace garment with an outfit list.' },
  )
  .pipe(fields)
export type Appearance3D = z.output<typeof recipeSchema3D>

export function defaultAppearance3D(base: Base3D): Appearance3D {
  const limits = controlLimits3D(base)
  return recipeSchema3D.parse({
    format: 2,
    kind: 'appearance3D',
    id: 'keeper',
    base,
    seed: 1,
    skin: 'source',
    body: neutrals(limits.body),
    face: neutrals(limits.face),
    outfit: [
      {
        id: 'signal',
        slot: 'torso',
        worn: true,
        thickness: 0.008,
        pattern: 'stripe',
        fabric: { shell: '#484a77', lining: '#ffffff', trim: '#f9c22b' },
        panels: ['front', 'back', 'chest', 'shoulders'].map((name, index) => {
          const centre = (index % 2) / 2,
            width = index < 2 ? 0.25 : 0.18
          return {
            id: name,
            on: 'torso',
            around: [centre - width, centre + width],
            nu: 25,
            nv: 24,
            along:
              index < 2
                ? [
                    { at: 'pelvis', ease: 0.01 },
                    { at: 'spine_04', ease: 0.01 },
                  ]
                : [
                    { at: 'spine_04', ease: 0.01 },
                    { at: 'neck_01', ease: 0.017 },
                  ],
          }
        }),
        seams: [
          { id: 'chest', join: ['front.v1', 'chest.v0'] },
          { id: 'shoulders', join: ['back.v1', 'shoulders.v0'] },
          { id: 'left', join: ['front.u1', 'back.u0'], trim: true },
          { id: 'right', join: ['back.u1', 'front.u0'] },
        ],
      },
    ],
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

export function validateRecipe(schema: typeof recipeSchema3D, input: unknown, file: string): Validation {
  const parsed = typeof input === 'string' ? parseJson(input) : { ok: true as const, value: input, lineOf: () => 1 }
  if (!parsed.ok)
    return {
      ok: false,
      problems: [{ file, path: [], line: parsed.line, message: parsed.message, fix: 'Check the JSON here.' }],
    }
  const result = schema.safeParse(parsed.value, { reportInput: true })
  if (result.success) return { ok: true, value: result.data }
  const problems: Finding[] = []
  const { lineOf } = parsed
  function report(path: Path, message: string, fix = '') {
    const name = path.join('.') || 'recipe'
    problems.push({ file, path, line: lineOf(path), message: `"${name}" ${message}`, fix })
  }
  for (const issue of result.error.issues) {
    const path = issue.path as Path
    if (issue.code === 'custom' && path[0] === 'format')
      problems.push({ file, path, line: lineOf(path), message: issue.message, fix: '' })
    else if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) report([...path, key], 'is an unknown field.', 'Remove it.')
    } else if (issue.input === undefined && issue.code !== 'custom') report(path, 'is missing.', 'Add it.')
    else if (issue.code === 'invalid_union' && path[0] === 'colours')
      report(path, 'must be custom, resurrect64 or a palette file.')
    else if (issue.code === 'invalid_union' && path[0] === 'outfit')
      report(path, 'needs a spine landmark or a share from 0 to 1.')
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
