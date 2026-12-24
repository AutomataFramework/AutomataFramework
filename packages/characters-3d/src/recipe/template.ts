import { suppliedTemplate } from './files.ts'
import { z } from 'zod'
import { contentValue, envelope, field, kind } from '@automataframework/core'
import { automataBase3D } from '@automataframework/base-3d'
import { humanJoints3D, type BoneMap3D, type HumanBone3D } from '@automataframework/3d/scene'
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
export type FaceLandmarks3D = z.output<typeof landmarks>
export type SkinPaintProfile3D = z.output<typeof paint>

const text = z.string().regex(/\S/, 'Write at least one non-space character.')
const joint = text.optional()
const bones = Object.fromEntries(
  Object.keys(humanJoints3D).map((part) => [
    part,
    field(joint, { label: part.replace(/[A-Z]/g, (letter) => ' ' + letter.toLowerCase()) }),
  ]),
) as Record<HumanBone3D, typeof joint>
const schema = z.strictObject({
  ...envelope('baseFigureTemplate3D', 1, id),
  label: field(text, { label: 'Figure name' }),
  archetype: field(z.enum(['female', 'male', 'neutral', 'custom']), { label: 'Archetype' }),
  model: field(id, { label: 'Body model', reference: 'model3D' }),
  boneMap: (z.strictObject(bones) as z.ZodType<BoneMap3D>).optional(),
  defaultHeightCentimetres: field(z.number().min(140).max(210), { label: 'Default height', unit: 'centimetre' }),
  faceLandmarks: landmarks.optional(),
  skinPaint: paint.optional(),
  source: z.strictObject({
    origin: field(z.enum(['made', 'generated', 'licensed']), { label: 'Origin' }),
    licence: field(text, { label: 'Licence' }),
    note: field(text.optional(), { label: 'Source note' }),
  }),
})
export type BaseFigureTemplate3D = z.output<typeof schema>
export const baseFigureTemplate3D = kind({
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

export function defaultTemplate3D(name: string): BaseFigureTemplate3D {
  const entry = automataBase3D.find((item) => item.id === name)
  if (!entry) throw Error('List a baseFigureTemplate3D file for "' + name + '" in automata.json.')
  return contentValue(baseFigureTemplate3D, suppliedTemplate(entry.template))
}
