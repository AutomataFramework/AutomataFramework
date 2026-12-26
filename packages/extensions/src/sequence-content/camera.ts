import { field, ticksFromSeconds } from '@automataframework/core'
import { z } from 'zod'
import { cameraStepParams3D } from './steps.ts'

const point = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const place = { control: 'vector3D', unit: 'metre' } as const
const label = z.string().min(1)
const duration = field(z.int().positive(), { label: 'Duration', unit: 'tick' })
const transition = {
  blendTicks: field(z.int().nonnegative().optional(), { label: 'Blend', unit: 'tick' }),
  ease: field(z.enum(['smooth', 'straight']).optional(), { label: 'Ease' }),
}
const release = z.strictObject({ release: field(z.literal(true), { label: 'Give back' }), ...transition })
const request = {
  ...transition,
  target: field(label.optional(), { label: 'Follow' }),
  priority: field(z.number().optional(), { label: 'Priority', unitless: 'Higher wins' }),
}
const projection = field(
  z
    .discriminatedUnion('type', [
      z.strictObject({
        type: field(z.literal('perspective'), { label: 'Projection' }),
        fieldOfView: field(z.number().min(10).max(120), { label: 'Field of view', unit: 'degree' }),
      }),
      z.strictObject({
        type: field(z.literal('orthographic'), { label: 'Projection' }),
        height: field(z.number().positive(), { label: 'Height', unit: 'metre' }),
      }),
    ])
    .optional(),
  { label: 'Projection' },
)
const railId = field(label, { label: 'Rail', reference: 'path3D' })
const distance = { unitless: 'Position along the rail' } as const
export const shot2D = z.union([
  release,
  z.strictObject({
    ...request,
    shot: z
      .union([
        field(label, { label: 'Shot' }),
        z.strictObject({
          position2D: field(z.strictObject({ x: z.number(), y: z.number() }), {
            label: 'Position',
            unit: 'pixel',
            control: 'vector2D',
          }),
          zoom: field(z.number().positive(), { label: 'Zoom', unitless: 'Magnification' }),
        }),
      ])
      .optional(),
  }),
])
export const shot3D = z.union([
  release,
  z
    .strictObject({
      ...request,
      mode: field(z.enum(['orbit', 'shoulder', 'firstPerson', 'rail', 'fixed']).optional(), { label: 'Mode' }),
      camera: field(label.optional(), { label: 'Scene camera' }),
      shot: z
        .union([
          z.strictObject({ object: field(label, { label: 'Object' }), projection }),
          z.strictObject({
            position3D: field(point, { ...place, label: 'Position' }),
            target3D: field(point, { ...place, label: 'Aim' }),
            projection,
          }),
        ])
        .optional(),
      orbit: z
        .strictObject({
          centre3D: field(point, { ...place, label: 'Centre' }),
          degrees: field(
            z
              .number()
              .min(-720)
              .max(720)
              .refine((value) => value !== 0),
            { label: 'Turn', unit: 'degree' },
          ),
          ticks: duration,
        })
        .optional(),
      rail: z
        .union([
          z.strictObject({
            id: railId,
            at: z.union([
              field(z.number().nonnegative(), { ...distance, label: 'At' }),
              field(z.literal('follow'), { label: 'Follow' }),
            ]),
          }),
          z.strictObject({
            id: railId,
            from: field(z.number().nonnegative().optional(), { ...distance, label: 'Start' }),
            to: field(z.number().nonnegative().optional(), { ...distance, label: 'End' }),
            ticks: duration,
            aim3D: field(point.optional(), { ...place, label: 'Aim' }),
          }),
        ])
        .optional(),
    })
    .refine(
      ({ mode, camera, shot, orbit, rail }) =>
        [mode ?? rail, camera, shot, orbit].filter(Boolean).length <= 1 && (!rail || !mode || mode === 'rail'),
      'Choose one shot.',
    ),
])

export function upgradeStep(value: unknown): unknown {
  if (!value || typeof value !== 'object' || !('type' in value)) return value
  if (value.type === 'together' && 'steps' in value && Array.isArray(value.steps)) {
    const { steps, ...rest } = value
    if (steps.length < 2 || steps.length > 4 || steps.some((step) => step?.type === 'together')) return value
    return {
      ...rest,
      type: 'parallel',
      lanes: steps.map((step, index) => ({ id: 'lane-' + (index + 1), steps: [upgradeStep(step)] })),
    }
  }
  if (
    value.type !== 'call' ||
    !('name' in value) ||
    typeof value.name !== 'string' ||
    !Object.hasOwn(cameraStepParams3D, value.name)
  )
    return value
  const { name, params = {}, ...rest } = value as Record<string, unknown>
  const result = cameraStepParams3D[name as keyof typeof cameraStepParams3D].safeParse(params)
  if (!result.success) return value
  const { seconds, ease, fieldOfView, around3D, rail, target3D, ...other } = result.data as Record<string, unknown>
  const ticks = typeof seconds === 'number' ? ticksFromSeconds(seconds) : undefined
  const step = { ...rest, type: 'camera3D', ...(ticks !== undefined && { ticks }) }
  const timing = ease ? { ease } : {}
  switch (name) {
    case 'camera.cut':
    case 'camera.move':
      return {
        ...step,
        ticks: ticks ?? 1,
        shot: {
          shot: {
            ...other,
            ...(target3D !== undefined && { target3D }),
            ...(fieldOfView !== undefined && { projection: { type: 'perspective', fieldOfView } }),
          },
          blendTicks: ticks ?? 0,
          ...timing,
        },
      }
    case 'camera.rail':
      return {
        ...step,
        shot: { rail: { id: rail, ...other, ticks, ...(target3D !== undefined && { aim3D: target3D }) }, ...timing },
      }
    case 'camera.orbit':
      return { ...step, shot: { orbit: { centre3D: around3D, ...other, ticks }, ...timing } }
    default:
      return {
        ...step,
        shot: {
          ...other,
          ...(name === 'camera.reset' && { release: true }),
          ...(ticks !== undefined && { blendTicks: ticks }),
        },
      }
  }
}
