import boy from '@automataframework/base-figures/templates/automata-boy.json' with { type: 'json' }
import girl from '@automataframework/base-figures/templates/automata-girl.json' with { type: 'json' }
import { z } from 'zod'
import { contentValue, envelope, field, kind } from '@automataframework/core'
import { humanJoints, type BoneMap, type HumanBone } from '@automataframework/3d/scene'
import { id } from './outfit.ts'

const distance = (label: string) => field(z.number(), { label, unit: 'millimetre' })
const curve = (label: string) => field(z.number(), { label, unitless: 'Curvature per millimetre' })
const share = (label: string) => field(z.number().min(0).max(1), { label, unit: 'share' })
const landmarks = z.strictObject({
  centre: distance('Centre of the face'),
  nose: distance('Height of the nose'),
  front: distance('Front of the nose'),
  eye: distance('Eye above the nose'),
  mouth: distance('Mouth relative to the nose'),
  chin: distance('Chin relative to the nose'),
})
const paint = z.strictObject({
  brow: z.strictObject({
    height: distance('Brow height'),
    centre: distance('Centre of the arch'),
    curve: curve('Arch curvature'),
    reach: distance('Brow reach'),
    thickness: distance('Brow thickness'),
  }),
  browHair: z.strictObject({
    redness: field(z.number().min(0).max(255), {
      label: 'Skin redness',
      unitless: 'Red minus green on an 8-bit scale',
    }),
    softness: field(z.number().min(0).max(255), { label: 'Edge softness', unitless: 'Colour steps on an 8-bit scale' }),
  }),
  lid: z.strictObject({ opening: distance('Lid opening'), curve: curve('Lid curvature') }),
  lip: z.strictObject({ offset: distance('Lip offset'), strength: share('Lip strength') }),
  lightSkinCorrection: share('Light skin correction'),
})
/** Locates facial features on a base mesh. */
export type FaceLandmarks = z.output<typeof landmarks>
/** Defines how a character's skin is painted. */
export type SkinPaintProfile = z.output<typeof paint>

const text = z.string().regex(/\S/, 'Write at least one non-space character.')
const joint = text.optional()
const bones = Object.fromEntries(
  Object.keys(humanJoints).map((part) => [
    part,
    field(joint, { label: part.replace(/[A-Z]/g, (letter) => ' ' + letter.toLowerCase()) }),
  ]),
) as Record<HumanBone, typeof joint>
const schema = z.strictObject({
  ...envelope('baseFigureTemplate3D', 1, id),
  label: field(text, { label: 'Figure name' }),
  archetype: field(z.enum(['female', 'male', 'neutral', 'custom']), { label: 'Archetype' }),
  model: field(id, { label: 'Body model', reference: 'model3D' }),
  boneMap: (z.strictObject(bones) as z.ZodType<BoneMap>).optional(),
  defaultHeightCentimetres: field(z.number().min(140).max(210), { label: 'Default height', unit: 'centimetre' }),
  faceLandmarks: landmarks.optional(),
  skinPaint: paint.optional(),
  source: z.strictObject({
    origin: field(z.enum(['made', 'generated', 'licensed']), { label: 'Origin' }),
    licence: field(text, { label: 'Licence' }),
    note: field(text.optional(), { label: 'Source note' }),
  }),
})
/** Describes the model and controls for a base figure. */
export type BaseFigureTemplate = z.output<typeof schema>
/** Validates base figure template resources. */
export const baseFigureTemplate = kind({
  name: 'baseFigureTemplate3D',
  format: 1,
  path: 'content/{id}.json',
  schema,
  explain(issue) {
    if (issue.path[0] === 'source' && issue.path[1] === 'licence')
      return { message: 'The figure needs a licence.', fix: 'State who may use and redistribute the model.' }
    return undefined
  },
})

/**
 * Looks up a bundled base figure template by ID.
 * @param name - Bundled template ID.
 */
export function defaultTemplate(name: string): BaseFigureTemplate {
  const entry = [boy, girl].find((item) => item.id === name)
  if (!entry) throw Error('List a baseFigureTemplate3D file for "' + name + '" in automata.json.')
  return contentValue(baseFigureTemplate, entry)
}
