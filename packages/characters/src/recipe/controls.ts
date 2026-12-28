import { id } from '../recipe-outfit/outfit.ts'
import { defaultTemplate, type BaseFigureTemplate } from './template.ts'
import { z } from 'zod'
import { field } from '@automataframework/core'

export const baseSchema3D = id
/** Describes the base used to shape a figure. */
export type Base = z.infer<typeof baseSchema3D>

const share = z.number().min(0).max(1)
const control = (label: string) => field(share, { label, unit: 'share', control: 'slider' })
/** Controls that a recipe may leave out, each with its label. */
function optionalShares<const Name extends string>(labels: Record<Name, string>) {
  const schema = share.default(0.5)
  const fields = Object.entries<string>(labels).map(([name, label]) => [
    name,
    field(schema, { label, unit: 'share', control: 'slider' }),
  ])
  return Object.fromEntries(fields) as Record<Name, typeof schema>
}
export const contours = {
  body: {
    fat: 'Body fat',
    bulk: 'Muscle bulk',
    bust: 'Bust fullness',
    seat: 'Seat fullness',
    neckLength: 'Neck length',
    hunch: 'Upper back curve',
    faceForward: 'Head projection',
    bodyAsymmetry: 'Uneven shoulders',
  },
  face: {
    cheekHeight: 'Cheek height',
    cheekWidth: 'Cheek width',
    browWeight: 'Brow weight',
    eyelidCrease: 'Eyelid crease depth',
    eyelidHood: 'Upper lid fullness',
  },
}
const body = z.strictObject({
  height: field(z.number().min(140).max(210), { label: 'Height', unit: 'centimetre' }),
  headTilt: field(z.number().min(-30).max(30).default(0), { label: 'Head tilt', unit: 'degree', control: 'angle' }),
  frame: control('Frame'),
  muscle: control('Muscle'),
  shoulders: control('Shoulders'),
  hips: control('Hips'),
  posture: control('Posture'),
  ...optionalShares({
    legs: 'Legs',
    arms: 'Arms',
    hands: 'Hands',
    feet: 'Feet',
    thighs: 'Thighs',
    calves: 'Calves',
    wrists: 'Wrists',
    ankles: 'Ankles',
    forearms: 'Forearms',
    neck: 'Neck',
    age: 'Age',
    chest: 'Chest',
    waist: 'Waist',
    torso: 'Torso',
    head: 'Head',
    ...contours.body,
  }),
})
const face = z.strictObject({
  width: control('Width'),
  jaw: control('Jaw'),
  eyeSize: control('Eye size'),
  eyeTilt: control('Eye tilt'),
  browArch: control('Arch of the brows'),
  lips: control('Lips'),
  ...optionalShares({
    chin: 'Chin',
    cheeks: 'Cheeks',
    forehead: 'Forehead',
    ears: 'Ears',
    asymmetry: 'Uneven sides',
    bridge: 'Bridge of the nose',
    nose: 'Nose',
    noseLength: 'Length of the nose',
    brows: 'Brows',
    eyeSpacing: 'Space between the eyes',
    eyeDepth: 'Depth of the eyes',
    mouthWidth: 'Width of the mouth',
    ...contours.face,
  }),
})
export const controls = { body, face }

type Control = z.ZodNumber | z.ZodDefault<z.ZodNumber>
function limits<Fields extends Record<string, Control>>(fields: Fields, height: number) {
  const entries = Object.entries(fields).map(([name, schema]) => {
    const number = schema instanceof z.ZodDefault ? schema.unwrap() : schema
    const neutral = name === 'height' ? height : schema instanceof z.ZodDefault ? schema.parse(undefined) : 0.5
    return [name, { min: number.minValue!, neutral, max: number.maxValue! }]
  })
  return Object.fromEntries(entries) as Record<keyof Fields, { min: number; neutral: number; max: number }>
}

/**
 * Returns the available shaping ranges for a base figure.
 * @param base - Base figure or template.
 */
export function controlLimits(base: Base | BaseFigureTemplate) {
  const height = (typeof base === 'string' ? defaultTemplate(base) : base).defaultHeightCentimetres
  return { body: limits(body.shape, height), face: limits(face.shape, height) }
}

export function neutrals<Fields extends Record<string, { neutral: number }>>(fields: Fields) {
  return Object.fromEntries(Object.entries(fields).map(([name, { neutral }]) => [name, neutral])) as Record<
    keyof Fields,
    number
  >
}
