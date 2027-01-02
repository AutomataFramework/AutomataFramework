import type { Atmosphere } from '../../appearance/types.ts'
import { measuredSky } from '../../built-scene/sky.ts'
import type { BuiltMesh } from '../../built-scene/types.ts'
import type { Surface } from '../../render-graph/surfaces/cache.ts'

export type BakedSky = 'field' | 'atlas' | false

export function bakedSkySource(mesh: BuiltMesh, mapped: boolean): BakedSky {
  if (mesh.probePivot3D) return false
  const measured = measuredSky.get(mesh.sky)
  if (measured !== undefined) return measured && 'field'
  return mapped && 'atlas'
}

// Probes replace a manually assigned atlas. An independent light field still describes the sky.
export function usesBakedSky(source: BakedSky | undefined, probes: boolean) {
  return source === 'field' || (source === 'atlas' && !probes)
}

// Cached draws keep this array while a camera or a blend changes the current atmosphere.
export function bakedSkyColours() {
  const values = new Float32Array(12)
  return {
    bind(surface: Pick<Surface, 'features' | 'inputs'>, source: BakedSky | undefined, probes: boolean) {
      if (!usesBakedSky(source, probes)) return
      surface.features?.push('BAKED_SKY')
      surface.inputs.bakedSky = values
    },
    update({ sky }: Atmosphere) {
      values.set(sky.top, 0)
      values.set(sky.horizon, 4)
      values.set(sky.ground, 8)
    },
  }
}
