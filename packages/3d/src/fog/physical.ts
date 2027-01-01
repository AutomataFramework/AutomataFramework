import { float, int } from 'three/tsl'
import { physicalLightSlots } from '../shaders/physical/frame/slots.ts'
import { sunlight } from '../shaders/physical/shadow/filter.ts'
import { clusterMask } from '../shaders/physical/lighting/light.ts'
import type { FogLighting } from './inject.ts'
export const physicalFogLights: FogLighting = (read, limit, orthographic, shadows, grid) => {
  const lights = physicalLightSlots(read)
  return {
    get direction() {
      return lights.sunDirection
    },
    get radiance() {
      return lights.sunRadiance
    },
    get ambientStrength() {
      return lights.ambientStrength
    },
    get count() {
      return int(lights.pointCount)
    },
    pointLight: lights.pointLight,
    visibility: (point) =>
      shadows ? sunlight({ lights, shadows, orthographic }, point, lights.sunDirection) : float(1),
    mask: (point) => clusterMask({ lights, limit, orthographic, grid }, point),
  }
}
