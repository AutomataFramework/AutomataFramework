import {
  type FieldChange,
  changeEach,
  changeFields,
  envelope,
  field,
  kind,
  positiveNumber,
  recordId,
  uniqueIds,
  unitShare,
  withIds,
} from '@automataframework/core'
import { z } from 'zod'
import type { BaseFigureTemplate } from './template.ts'
import { type Base, baseSchema3D, contours, controls, controlLimits, neutrals } from './controls.ts'
import { id, colour, outfit as outfitSchema, layeredOutfit } from '../recipe-outfit/outfit.ts'
export { colour }
const share = unitShare()
const point = z.tuple([z.number(), z.number(), z.number()])
const line = { label: 'Guide line', unit: 'metre', control: 'path3D' } as const
const piece = z.strictObject({
  id: recordId,
  guide: field(z.tuple([point, point, point, point]), line),
  width: field(positiveNumber(), { label: 'Width', unit: 'metre' }),
})
const style = (label: string) => field(share.optional(), { label, unit: 'share' })
const hairSchema = z.strictObject({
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
  base: field(baseSchema3D, { label: 'Base figure', reference: 'baseFigureTemplate3D', control: 'reference' }),
  seed: field(z.int(), { label: 'Seed', unitless: 'Any whole number' }),
  skin: field(z.union([z.literal('source'), colour]), { label: 'Skin', control: 'colour' }),
  colours: field(
    z
      .union([
        z.enum(['custom', 'resurrect64']),
        z.strictObject({
          palette: z.union([
            field(
              id.refine((name) => name !== 'resurrect64'),
              { label: 'Palette', reference: 'palette' },
            ),
            field(z.string().min(1), { label: 'Palette file' }),
          ]),
        }),
      ])
      .default('custom'),
    { label: 'Colours' },
  ),
  ...controls,
  outfit: outfitSchema,
  hair: hairSchema,
})
export const appearanceFileSchema = recipeSchema3D.extend({
  outfit: z.union([outfitSchema, field(id, { label: 'Outfit', reference: 'outfit3D' })]),
  hair: z.union([hairSchema, field(id, { label: 'Hair', reference: 'hair3D' })]),
})
/** Stores a versioned character appearance resource. */
export type AppearanceFile = z.output<typeof appearanceFileSchema>
/** Describes the body, face and styling of a character. */
export type Appearance = z.output<typeof recipeSchema3D>
type Recipe = z.input<typeof appearanceFileSchema>
/** A recipe as code may write it. Format 2 had a second name for the Resurrect 64 palette. */
export type AppearanceInput3D =
  Recipe | (Omit<Recipe, 'format' | 'colours'> & { format: 2; colours?: Recipe['colours'] | 'automata' })

const byKind = ({ kind: name }: Readonly<Record<string, unknown>>) => String(name)
const garments = (trims: FieldChange, stations: FieldChange) =>
  changeEach(changeFields({ trims, panels: changeEach(changeFields({ along: stations })) }))
const nameGarments = garments(withIds(byKind), withIds('station'))
const namePieces = changeFields({ pieces: withIds('piece') })
export const nameRecords = changeFields({ outfit: nameGarments, hair: namePieces })
/** Validates and upgrades layered outfit files. */
export const outfit = kind({
  name: 'outfit3D',
  format: 3,
  path: 'content/{id}.json',
  schema: z.strictObject({ ...envelope('outfit3D', 3, id), garments: layeredOutfit }),
  upgrades: {
    1: changeFields({ garments: nameGarments }),
    2: changeFields({
      garments: (items) =>
        Array.isArray(items)
          ? items.map((item, index) =>
              item && typeof item === 'object' && !Array.isArray(item) ? { ...item, layer: index + 1 } : item,
            )
          : items,
    }),
  },
})
/** Validates and upgrades hairstyle files. */
export const hair = kind({
  name: 'hair3D',
  format: 2,
  path: 'content/{id}.json',
  schema: z.strictObject({ ...hairSchema.shape, ...envelope('hair3D', 2, id) }),
  upgrades: { 1: namePieces },
})
const dropIds = changeEach((record) => {
  const { id: _id, ...rest } = record as { id: string }
  return rest
})
const withoutIds = changeFields({ outfit: garments(dropIds, dropIds), hair: changeFields({ pieces: dropIds }) })
// Preserve the recipe digest of figures authored before these optional controls.
function explicitContours(group: 'body' | 'face', values: Record<string, number>) {
  return Object.fromEntries(
    Object.entries(values).filter(([name, value]) => value !== 0.5 || !Object.hasOwn(contours[group], name)),
  )
}

/** What a figure is made from, as format 2 wrote it. Names change no figure, so a figure of any format stays valid. */
export const madeFrom = ({ uid: _uid, ...recipe }: Appearance) =>
  withoutIds({
    ...recipe,
    body: explicitContours('body', recipe.body),
    face: explicitContours('face', recipe.face),
    format: 2,
    outfit: recipe.outfit.map(({ layer: _layer, wears, ...item }) => (wears ? { ...item, wears } : item)),
  }) as Omit<Recipe, 'uid'>

/**
 * Creates an appearance within a base figure's control limits.
 * @param base - Base figure or template.
 */
export function defaultAppearance(base: Base | BaseFigureTemplate): Appearance {
  const limits = controlLimits(base)
  const recipe = nameRecords({
    format: 4,
    kind: 'appearance3D',
    id: 'keeper',
    base: typeof base === 'string' ? base : base.id,
    seed: 1,
    skin: 'source',
    body: neutrals(limits.body),
    face: neutrals(limits.face),
    outfit: [
      {
        id: 'signal',
        layer: 1,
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
