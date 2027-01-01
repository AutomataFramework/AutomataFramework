import { int } from 'three/tsl'
import { retroLightSlots } from '../../shaders/retro/light/slots.ts'
import { retroLightLength, retroPointLimit } from '../../shaders/retro/light/layout.ts'
import { physicalLightSlots } from '../../shaders/shared/shadows/slots.ts'
import type { FogLighting } from './lighting.ts'
export const retroFogLights: FogLighting = (read, limit, orthographic, mode, shadows) => {
  const lights = retroLightSlots(read)
  const sun = lights.sunDirectionStrength
  return {
    direction: sun.xyz,
    radiance: lights.sunTintAmbient.rgb.mul(sun.w),
    ambientStrength: lights.sunTintAmbient.w,
    count: int(Math.min(limit, retroPointLimit)),
    pointLight: lights.pointLight,
    shadow: shadows && {
      lights: physicalLightSlots((index) =>
        read(typeof index === 'number' ? index + retroLightLength : index.add(retroLightLength)),
      ),
      shadows,
      orthographic,
      mode,
    },
  }
}
