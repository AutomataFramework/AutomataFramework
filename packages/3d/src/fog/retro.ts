import { float, int } from 'three/tsl'
import { retroLightSlots } from '../shaders/retro/light/slots.ts'
import { retroPointLimit } from '../shaders/retro/light/layout.ts'
import { visibility } from '../shaders/retro/light/light.ts'
import type { FogLighting } from './inject.ts'
export const retroFogLights: FogLighting = (read, limit, _orthographic, shadow) => {
  const lights = retroLightSlots(read)
  const sun = lights.sunDirectionStrength
  return {
    direction: sun.xyz,
    radiance: lights.sunTintAmbient.rgb.mul(sun.w),
    ambientStrength: lights.sunTintAmbient.w,
    count: int(Math.min(limit, retroPointLimit)),
    pointLight: lights.pointLight,
    visibility: (point) => (shadow ? visibility({ lights, shadow }, point, float(1)) : float(1)),
  }
}
