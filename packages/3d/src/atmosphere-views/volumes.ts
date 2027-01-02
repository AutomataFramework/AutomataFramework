import { invert3D } from '../geometry/matrix.ts'
import type { ResolvedScene } from '../scene/resolve.ts'
import type { AtmosphereVolume } from '../scene/volumes/atmosphere.ts'
import type { Atmosphere } from '../appearance/types.ts'
import type { AtmosphereOverride } from './resolve.ts'

export function atmosphereVolumes(scene: ResolvedScene | undefined, find: (id: string) => Atmosphere) {
  const volumes: AtmosphereOverride[] = []
  for (const { id, visible, components, world } of scene?.objects ?? []) {
    const volume = components?.atmosphereVolume3D as AtmosphereVolume | undefined
    if (!visible || !volume || !volume.weight) continue
    const matrix = scene?.currentWorld?.(id) ?? world
    const inverse = invert3D(matrix)
    if (!inverse) continue
    const position3D = { x: matrix[12]!, y: matrix[13]!, z: matrix[14]! }
    volumes.push({ ...volume, id, inverse, position3D, atmosphere: find(volume.atmosphere) })
  }
  return volumes
}
