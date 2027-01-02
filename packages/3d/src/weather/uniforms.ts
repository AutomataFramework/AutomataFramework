import type { RenderOwner } from '@automataframework/core/render'
import type { Atmosphere } from '../appearance/types.ts'
import type { WeatherLayers } from '../look/weather/layers.ts'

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
  let declared = false
  return (air?: Atmosphere, seconds = 0, grown?: number, lessMotion = false, layers?: WeatherLayers) => {
    const current = windFrame(air?.wind, seconds, lessMotion)
    const prior = !previous || lessMotion || previous.time > seconds ? current : previous
    globalUniforms.set('windDirection', [current.direction, prior.direction])
    globalUniforms.set('windSpeed', [current.speed, prior.speed])
    globalUniforms.set('windTime', [seconds, prior.time])
    previous = current
    const { direction } = current
    const time = lessMotion ? 0 : seconds
    const drift = (air?.wind.speed ?? 0) * time * 0.02
    const rain = layers?.rain === false ? 0 : (air?.rain ?? 0)
    const wetness = layers?.wetness === false ? 0 : (air?.wetness ?? rain)
    const snow = air?.snow ?? 0
    globalUniforms.set('grown', grown ?? Number(wetness > 0))
    // Uniform nodes share the renderer's allocation order with compute passes.
    if (!declared && (rain > 0 || snow > 0 || air?.wetness !== undefined)) {
      for (const name of ['wetness', 'rainStrength', 'snowStrength']) globalUniforms.declare(name, 'f32')
      globalUniforms.declare('snowLayers', 'vec4')
      declared = true
    }
    if (declared) {
      globalUniforms.set('rainStrength', rain)
      globalUniforms.set('wetness', wetness)
      globalUniforms.set('snowStrength', snow)
      globalUniforms.set('snowLayers', [Number(layers?.buildup !== false), Number(layers?.crystals !== false), 0, 0])
    }
    // Keep the original packed row for existing puddle programs.
    globalUniforms.set('surfaceRain', [wetness, time, Math.cos(direction) * drift, Math.sin(direction) * drift])
    return {
      rain,
      wetness,
      snow,
      time,
      legacy: !snow && air?.wetness === undefined && (!layers || !Object.keys(layers).length),
    }
  }
}
