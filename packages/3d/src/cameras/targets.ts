import { cameraComponent } from '../camera-content/scene.ts'
import { z } from 'zod'
import { field } from '@automataframework/core'
import type { AimTarget } from './aim.ts'
import type { ResolvedScene } from '../scene/resolve.ts'

/** Provides scene component schemas for cameras and aim targets. */
export const cameraComponents = {
  camera3D: cameraComponent,
  aimTarget3D: z.strictObject({ radius: field(z.number().positive(), { label: 'Radius', unit: 'metre' }) }),
}

/**
 * Collects aim targets from a resolved scene.
 * @param resolved - Resolved scene to inspect.
 */
export function aimTargets(resolved: ResolvedScene): AimTarget[] {
  const targets: AimTarget[] = []
  for (const { id, world, components } of resolved.objects) {
    if (!components?.aimTarget3D) continue
    const { radius } = cameraComponents.aimTarget3D.parse(components.aimTarget3D)
    const position3D = { x: world[12]!, y: world[13]!, z: world[14]! }
    targets.push({ id, position3D, radius, ...(components.body3D ? { body: id } : {}) })
  }
  return targets
}

/**
 * Lists scene objects eligible to fade out of the camera's way.
 * @param resolved - Resolved scene to inspect.
 */
export function fadeable(resolved: ResolvedScene) {
  return resolved.objects
    .filter(({ components, tags }) => {
      const type = (components?.body3D as { type: string } | undefined)?.type
      return (type === 'static' || type === 'fixed') && !tags.includes('keep')
    })
    .map(({ id }) => id)
    .toSorted()
}
