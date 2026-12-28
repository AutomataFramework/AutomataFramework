import type { RenderOwner } from '@automataframework/core/render'
import type { Atmosphere } from '../../appearance/types.ts'

export function surfaceWeather({ globalUniforms }: RenderOwner) {
  globalUniforms.declare('grown', 'f32')
  globalUniforms.declare('surfaceRain', 'vec4')
  return (air?: Atmosphere, seconds = 0, grown = Number((air?.rain ?? 0) > 0), lessMotion = false) => {
    const direction = ((air?.wind.direction ?? 0) * Math.PI) / 180
    const speed = air?.wind.speed ?? 0
    globalUniforms.set('grown', grown)
    globalUniforms.set('surfaceRain', [
      air?.rain ?? 0,
      lessMotion ? 0 : seconds,
      Math.cos(direction) * speed,
      Math.sin(direction) * speed,
    ])
  }
}
