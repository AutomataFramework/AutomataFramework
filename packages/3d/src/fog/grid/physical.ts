import { int } from 'three/tsl'
import { physicalLightSlots } from '../../shaders/physical/frame/slots.ts'
import { clusterMask } from '../../shaders/physical/lighting/light.ts'
import type { FogLighting } from './lighting.ts'
export const physicalFogLights: FogLighting = (read, limit, orthographic, mode, shadows, grid) => {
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
    shadow: shadows && { lights, shadows, orthographic, mode },
    mask: (point) => clusterMask({ lights, limit, orthographic, grid }, point),
  }
}
