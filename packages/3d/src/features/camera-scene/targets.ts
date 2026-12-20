import { z } from 'zod'
import type { AimTarget3D } from '../aim-help/aim.ts'
import type { ResolvedScene3D } from '../scene-resolve/resolve.ts'
import { worldRail3D } from '../rail/rail.ts'
import { camerasKind3D } from '../camera-settings/settings.ts'

const point = z.strictObject({ x: z.number(), y: z.number(), z: z.number() })
const railSettings = z.strictObject({
  aim: z.enum(['fixed', 'target']).optional(),
  fieldOfView: z.number().min(10).max(120).optional(),
  headHeight: z.number().positive().optional(),
})
const camera3D = z
  .strictObject({
    mode: z.enum(['rail', 'orbit', 'shoulder']).optional(),
    default: z.boolean().default(false),
    priority: z.number().default(0),
    widen: z.number().default(0),
    rail: z.string().min(1).optional(),
    aim: z.enum(['fixed', 'target']).optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
  })
  .superRefine(({ mode, settings }, context) => {
    if (!settings) return
    const valid =
      mode === 'rail'
        ? railSettings.safeParse(settings).success
        : mode && camerasKind3D.safeParse({ [mode]: settings }).success
    if (!valid) context.addIssue({ code: 'custom', path: ['settings'], message: 'Use settings for this camera mode' })
  })
export const cameraComponents3D = {
  camera3D,
  rail3D: z.strictObject({
    points3D: z.array(point).min(2, 'Give the rail at least two points').max(64, 'Use at most 64 points'),
  }),
  aimTarget3D: z.strictObject({ radius: z.number().positive('Use a radius greater than zero') }),
}

export function sceneCameras3D({ objects }: ResolvedScene3D) {
  return objects.flatMap(({ id, components, region }) =>
    components?.camera3D ? [{ id, region, ...camera3D.parse(components.camera3D) }] : [],
  )
}
export function sceneRails3D({ objects }: ResolvedScene3D) {
  return objects.flatMap(({ id, components, world }) => {
    if (!components?.rail3D) return []
    const { points3D } = cameraComponents3D.rail3D.parse(components.rail3D)
    return [{ id, ...worldRail3D(points3D, world) }]
  })
}

export function aimTargets3D(resolved: ResolvedScene3D): AimTarget3D[] {
  const targets: AimTarget3D[] = []
  for (const { id, world, components } of resolved.objects) {
    if (!components?.aimTarget3D) continue
    const { radius } = cameraComponents3D.aimTarget3D.parse(components.aimTarget3D)
    const position3D = { x: world[12]!, y: world[13]!, z: world[14]! }
    targets.push({ id, position3D, radius, ...(components.body3D ? { body: id } : {}) })
  }
  return targets
}
