import type { RenderOwner } from '@automataframework/core/render'
import type { Atmosphere } from '../../appearance/types.ts'

export function surfaceWeather({ globalUniforms }: RenderOwner) {
  globalUniforms.declare('grown', 'f32')
  globalUniforms.declare('surfaceRain', 'vec4')
  return (air?: Atmosphere, seconds = 0, grown = Number((air?.rain ?? 0) > 0), lessMotion = false) => {
    const direction = ((air?.wind.direction ?? 0) * Math.PI) / 180
    const time = lessMotion ? 0 : seconds
    const drift = (air?.wind.speed ?? 0) * time * 0.02
    globalUniforms.set('grown', grown)
    globalUniforms.set('surfaceRain', [air?.rain ?? 0, time, Math.cos(direction) * drift, Math.sin(direction) * drift])
  }
}
