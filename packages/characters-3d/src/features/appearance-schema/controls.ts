import { automataBase3D } from '@automataframework/base-3d'
import { z } from 'zod'

export const baseSchema3D = z.enum(automataBase3D.map(({ id }) => id))
export type Base3D = z.infer<typeof baseSchema3D>

const share = z.number().min(0).max(1)
function optionalShares<const Name extends string>(...names: Name[]) {
  const field = share.default(0.5)
  return Object.fromEntries(names.map((name) => [name, field])) as Record<Name, typeof field>
}
const body = z.strictObject({
  height: z.number().min(140).max(210),
  headTilt: z.number().min(-30).max(30).default(0),
  frame: share,
  muscle: share,
  shoulders: share,
  hips: share,
  posture: share,
  ...optionalShares('legs', 'arms', 'hands', 'feet', 'thighs', 'calves', 'wrists', 'ankles', 'forearms'),
  ...optionalShares('neck', 'age', 'chest', 'waist', 'torso', 'head'),
})
const face = z.strictObject({
  width: share,
  jaw: share,
  eyeSize: share,
  eyeTilt: share,
  browArch: share,
  lips: share,
  ...optionalShares('chin', 'cheeks', 'forehead', 'ears', 'asymmetry'),
  ...optionalShares('bridge', 'nose', 'noseLength', 'brows', 'eyeSpacing', 'eyeDepth', 'mouthWidth'),
})
export const controls = { body, face }

type Control = z.ZodNumber | z.ZodDefault<z.ZodNumber>
function limits<Fields extends Record<string, Control>>(fields: Fields, height: number) {
  const entries = Object.entries(fields).map(([name, field]) => {
    const number = field instanceof z.ZodDefault ? field.unwrap() : field
    const neutral = name === 'height' ? height : field instanceof z.ZodDefault ? field.parse(undefined) : 0.5
    return [name, { min: number.minValue!, neutral, max: number.maxValue! }]
  })
  return Object.fromEntries(entries) as Record<keyof Fields, { min: number; neutral: number; max: number }>
}

export function controlLimits3D(base: Base3D) {
  const height = baseSchema3D.parse(base) === 'automata-boy' ? 176 : 164
  return { body: limits(body.shape, height), face: limits(face.shape, height) }
}

export function neutrals<Fields extends Record<string, { neutral: number }>>(fields: Fields) {
  return Object.fromEntries(Object.entries(fields).map(([name, { neutral }]) => [name, neutral])) as Record<
    keyof Fields,
    number
  >
}
