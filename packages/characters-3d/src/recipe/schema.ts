import {
  type FieldChange,
  type ContentKind,
  type Explanation,
  type Path,
  type Problem,
  changeEach,
  changeFields,
  envelope,
  field,
  parseJson,
  readContent,
  recordId,
  uniqueIds,
  withIds,
} from '@automataframework/core'
import { z } from 'zod'
import { type Base3D, baseSchema3D, controls, controlLimits3D, neutrals } from './controls.ts'
import { id, colour, outfit } from './outfit.ts'
export { colour }
const share = z.number().min(0).max(1)
const point = z.tuple([z.number(), z.number(), z.number()])
const line = { label: 'Guide line', unit: 'metre', control: 'path3D' } as const
const piece = z.strictObject({
  id: recordId,
  guide: field(z.tuple([point, point, point, point]), line),
  width: field(z.number().positive(), { label: 'Width', unit: 'metre' }),
})
const style = (label: string) => field(share.optional(), { label, unit: 'share' })
const hair = z.strictObject({
  id: field(id, { label: 'Id' }),
  part: field(z.number().min(-1).max(1), { label: 'Parting', unitless: '-1 is one side and 1 is the other' }),
  taper: field(share, { label: 'Taper', unit: 'share' }),
  locks: field(z.int().positive(), { label: 'Locks', unit: 'count' }),
  guide: field(z.array(z.tuple([share, z.number().nonnegative(), z.number().nonnegative()])).min(2), {
    label: 'Shape of a lock',
    unitless: 'Shares of the length and of the head',
    control: 'curve',
  }),
  pieces: z.array(piece).superRefine(uniqueIds).optional(),
  lift: field(z.number().min(0).max(0.6).optional(), { label: 'Lift', unit: 'share' }),
  wave: style('Wave'),
  flick: field(z.number().min(-0.5).max(0.5).optional(), { label: 'Flick', unit: 'share' }),
  sweep: style('Sweep'),
  shag: style('Shag'),
  base: field(colour, { label: 'Colour', control: 'colour' }),
  highlight: field(colour, { label: 'Highlight', control: 'colour' }),
})

export const recipeSchema3D = z.strictObject({
  ...envelope('appearance3D', 4, id),
  base: field(baseSchema3D, { label: 'Base figure' }),
  seed: field(z.int(), { label: 'Seed', unitless: 'Any whole number' }),
  skin: field(z.union([z.literal('source'), colour]), { label: 'Skin', control: 'colour' }),
  colours: field(
    z
      .union([
        z.enum(['custom', 'resurrect64']),
        z.strictObject({ palette: field(z.string().min(1), { label: 'Palette file' }) }),
      ])
      .default('custom'),
    { label: 'Colours' },
  ),
  ...controls,
  outfit,
  hair,
})
export type Appearance3D = z.output<typeof recipeSchema3D>
type Recipe = z.input<typeof recipeSchema3D>
/** A recipe as code may write it. Format 2 had a second name for the Resurrect 64 palette. */
export type AppearanceInput3D =
  Recipe | (Omit<Recipe, 'format' | 'colours'> & { format: 2; colours?: Recipe['colours'] | 'automata' })

const byKind = ({ kind }: Readonly<Record<string, unknown>>) => String(kind)
const recipeRecords = (trims: FieldChange, stations: FieldChange, pieces: FieldChange) =>
  changeFields({
    outfit: changeEach(changeFields({ trims, panels: changeEach(changeFields({ along: stations })) })),
    hair: changeFields({ pieces }),
  })
export const nameRecords = recipeRecords(withIds(byKind), withIds('station'), withIds('piece'))
const dropIds = changeEach((record) => {
  const { id: _id, ...rest } = record as { id: string }
  return rest
})
const withoutIds = recipeRecords(dropIds, dropIds, dropIds)
/** What a figure is made from, as format 2 wrote it. Names change no figure, so a figure of any format stays valid. */
export const madeFrom = ({ uid: _uid, ...recipe }: Appearance3D) =>
  withoutIds({ ...recipe, format: 2 }) as Omit<Recipe, 'uid'>

export function defaultAppearance3D(base: Base3D): Appearance3D {
  const limits = controlLimits3D(base)
  const recipe = nameRecords({
    format: 4,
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
  return recipeSchema3D.parse(recipe)
}

type Finding = Problem & { path: Path }
type Validation = { ok: true; value: Appearance3D } | { ok: false; problems: Finding[] }

/** Format 1 had one garment, which nothing can turn into an outfit. */
export const withoutOutfit = ({ path }: z.core.$ZodIssue, file: unknown): Explanation | undefined =>
  path[0] === 'format' && (file as { format?: unknown }).format === 1
    ? { message: 'Use format 2 and replace garment with an outfit list.' }
    : undefined

/** What a recipe check says about one finding. */
function recipeWords(issue: z.core.$ZodIssue, file: unknown): Explanation | Explanation[] {
  const old = withoutOutfit(issue, file)
  if (old) return { ...old, fix: '' }
  const { path } = issue
  const say = (message: string, fix = '', at = path) => ({
    path: at,
    message: `"${at.join('.') || 'recipe'}" ${message}`,
    fix,
  })
  if (issue.code === 'unrecognized_keys')
    return issue.keys.map((key) => say('is an unknown field.', 'Remove it.', [...path, key]))
  if (issue.input === undefined && issue.code !== 'custom') return say('is missing.', 'Add it.')
  switch (issue.code) {
    case 'invalid_union':
      if (path[0] === 'colours') return say('must be custom, resurrect64 or a palette file.')
      if (path[0] === 'outfit') return say('needs a spine landmark or a share from 0 to 1.')
      return say('must be source or a colour written as #rrggbb.')
    case 'too_small':
    case 'too_big': {
      const small = issue.code === 'too_small'
      const bound = small ? issue.minimum : issue.maximum
      const words = issue.inclusive ? (small ? 'at least' : 'at most') : small ? 'more than' : 'less than'
      return say(issue.origin === 'array' ? `needs ${words} ${bound} items.` : `must be ${words} ${bound}.`)
    }
    case 'invalid_value':
      return say('must be ' + issue.values.join(' or ') + '.')
    case 'invalid_type':
      return say(`needs a value of type ${issue.expected}.`)
    default:
      return say(issue.message)
  }
}

export function validateRecipe(kind: ContentKind<Appearance3D>, input: unknown, file: string): Validation {
  const parsed = typeof input === 'string' ? parseJson(input) : { ok: true as const, value: input, lineOf: () => 1 }
  if (!parsed.ok)
    return {
      ok: false,
      problems: [{ file, path: [], line: parsed.line, message: parsed.message, fix: 'Check the JSON here.' }],
    }
  const read = readContent({ ...kind, explain: recipeWords }, parsed.value, { file })
  if (read.ok) return read
  return {
    ok: false,
    problems: read.problems.map((found) => Object.assign(found, { line: parsed.lineOf(found.path) })),
  }
}
