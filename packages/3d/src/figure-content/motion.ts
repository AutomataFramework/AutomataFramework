import { animation3D, eases, envelope, field, kind, recordId, uniqueIds, type EaseName } from '@automataframework/core'
import { z } from 'zod'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const name = z.string().min(1)
const vector = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const joint = z
  .strictObject({
    position3D: field(vector.optional(), { label: 'Position', control: 'vector3D', unit: 'metre' }),
    rotation3D: field(vector.extend({ w: z.number() }).optional(), {
      label: 'Rotation',
      control: 'rotation3D',
      unitless: 'Quaternion',
    }),
    scale3D: field(vector.optional(), {
      label: 'Scale',
      control: 'vector3D',
      unitless: 'Multiples of the original size',
    }),
  })
  .refine(
    (value) => value.position3D !== undefined || value.rotation3D !== undefined || value.scale3D !== undefined,
    'Set a position, rotation or scale.',
  )
const pose = z.strictObject({
  ...envelope('pose3D', 1, id),
  joints: z.record(name, joint),
})

const frame = z.int().nonnegative()
const marker = z.strictObject({
  id: recordId,
  frame: field(frame, { label: 'Frame', unit: 'frame' }),
  name: field(name, { label: 'Event' }),
  data: field(z.json().optional(), { label: 'Event data' }),
})
const property = field(name, { label: 'Field' })
const key = z.strictObject({
  id: recordId,
  at: field(frame, { label: 'At', unit: 'frame' }),
  value: field(z.number(), { label: 'Value', unitless: 'In the units of the target field' }),
  ease: field(z.enum([...(Object.keys(eases) as EaseName[]), 'step'] as const).optional(), { label: 'Easing' }),
})
const track = z.strictObject({
  id: recordId,
  target: z.union([
    z.strictObject({ trait: field(name, { label: 'Trait' }), field: property }),
    z.strictObject({ object: field(name, { label: 'Scene object' }), field: property }),
  ]),
  keys: z
    .array(key)
    .min(1)
    .superRefine(uniqueIds)
    .refine(
      (keys) => keys.every(({ at }, index) => index === 0 || at > keys[index - 1]!.at),
      'Put keys in increasing frame order.',
    ),
})
const clip = z.strictObject({
  ...envelope('clip3D', 1, id),
  source: z.strictObject({
    model: field(id, { label: 'Model', reference: 'model3D' }),
    clip: field(name, { label: 'Clip in the model' }),
  }),
  framesPerSecond: field(z.number().positive(), { label: 'Frames per second', unit: 'hertz' }),
  loop: field(z.boolean(), { label: 'Loops' }),
  markers: z.array(marker).superRefine(uniqueIds),
  propertyTracks: z.array(track).superRefine(uniqueIds).optional(),
})

/** Describes a saved skeletal pose. */
export type PoseFile = z.infer<typeof pose>
/** Describes an animation clip for a figure. */
export type ClipFile = z.infer<typeof clip>
export const motionKinds3D = {
  animation3D,
  pose3D: kind({ name: 'pose3D', format: 1, path: 'content/{id}.json', schema: pose }),
  clip3D: kind({ name: 'clip3D', format: 1, path: 'content/{id}.json', schema: clip }),
}
