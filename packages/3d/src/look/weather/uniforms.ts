import type { RenderOwner } from '@automataframework/core/render'
import type { Atmosphere } from '../../appearance/types.ts'

export function windFrame(wind: Atmosphere['wind'] | undefined, time: number, lessMotion: boolean) {
  const direction = ((wind?.direction ?? 0) * Math.PI) / 180
  const speed = lessMotion ? 0 : (wind?.speed ?? 0)
  return { direction, speed, time }
}

export function surfaceWeather({ globalUniforms }: RenderOwner) {
  globalUniforms.declare('grown', 'f32')
  globalUniforms.declare('surfaceRain', 'vec4')
  globalUniforms.declare('windDirection', 'vec2')
  globalUniforms.declare('windSpeed', 'vec2')
  globalUniforms.declare('windTime', 'vec2')
  let previous: ReturnType<typeof windFrame> | undefined
  return (air?: Atmosphere, seconds = 0, grown = Number((air?.rain ?? 0) > 0), lessMotion = false) => {
    const current = windFrame(air?.wind, seconds, lessMotion)
    const prior = !previous || lessMotion || previous.time > seconds ? current : previous
    globalUniforms.set('windDirection', [current.direction, prior.direction])
    globalUniforms.set('windSpeed', [current.speed, prior.speed])
    globalUniforms.set('windTime', [seconds, prior.time])
    previous = current
    const { direction } = current
    const time = lessMotion ? 0 : seconds
    const drift = (air?.wind.speed ?? 0) * time * 0.02
    globalUniforms.set('grown', grown)
    globalUniforms.set('surfaceRain', [air?.rain ?? 0, time, Math.cos(direction) * drift, Math.sin(direction) * drift])
  }
}
