import { cameraComponent } from '../camera-content/scene.ts'
import { z } from 'zod'
import { field } from '@automataframework/core'
import type { AimTarget3D } from './aim.ts'
import type { ResolvedScene3D } from '../scene/resolve.ts'

export const cameraComponents3D = {
  camera3D: cameraComponent,
  aimTarget3D: z.strictObject({ radius: field(z.number().positive(), { label: 'Radius', unit: 'metre' }) }),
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

export function fadeable3D(resolved: ResolvedScene3D) {
  return resolved.objects
    .filter(({ components, tags }) => {
      const type = (components?.body3D as { type: string } | undefined)?.type
      return (type === 'static' || type === 'fixed') && !tags.includes('keep')
    })
    .map(({ id }) => id)
    .toSorted()
}
