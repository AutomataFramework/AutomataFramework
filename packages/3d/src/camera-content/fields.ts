import { field } from '@automataframework/core'
import { z } from 'zod'
import { notes, vector } from '../prefabs/shapes.ts'
const name = z.string().min(1)
const fieldOfView = field(z.number().min(10).max(120), { label: 'Field of view', unit: 'degree' })
export const projectionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: field(z.literal('perspective'), { label: 'Projection' }), fieldOfView }),
  z.strictObject({
    type: field(z.literal('orthographic'), { label: 'Projection' }),
    height: field(z.number().positive(), { label: 'View height', unit: 'metre' }),
  }),
])
export const cameraModes = z.enum(['orbit', 'shoulder', 'firstPerson', 'rail', 'fixed'])
const height = field(z.number().positive().optional(), { label: 'Eye height', unit: 'metre' })
const position = field(vector, notes.position3D)
const lens = { projection: projectionSchema.optional() }
export const rigFields = {
  ...lens,
  mode: field(cameraModes.optional(), { label: 'Camera mode' }),
  target: field(name.optional(), { label: 'Target' }),
  turns: field(z.boolean().optional(), { label: 'Player can turn' }),
  preset: field(z.enum(['isometric', 'topDown', 'overShoulder', 'firstPerson', 'fixedAngle']).optional(), {
    label: 'Starting preset',
  }),
  yaw: field(z.number().min(-180).max(180).optional(), { label: 'Starting yaw', unit: 'degree', control: 'angle' }),
  pitch: field(z.number().min(-89).max(89).optional(), { label: 'Starting pitch', unit: 'degree', control: 'angle' }),
  body: field(name.optional(), { label: 'Body' }),
  aim: field(name.optional(), { label: 'Aim' }),
  extensions: z.array(field(name, { label: 'Extension' })).optional(),
  firstPerson: z.strictObject({ ...lens, headHeight: height, fieldOfView: fieldOfView.optional() }).optional(),
  rail: z
    .strictObject({
      ...lens,
      id: field(name.optional(), { label: 'Path' }),
      headHeight: height,
      fieldOfView: fieldOfView.optional(),
      aim: field(z.enum(['fixed', 'target']).optional(), { label: 'Rail aim' }),
    })
    .optional(),
  fixed: z
    .union([
      z.strictObject({ ...lens, object: field(name, { label: 'Object' }) }),
      z.strictObject({ ...lens, position3D: position, target3D: position }),
    ])
    .optional(),
}
