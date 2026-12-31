import type { AtmosphereFields, FogFields } from '../../atmospheres/files.ts'

type Scattering = NonNullable<AtmosphereFields['scattering']>
type Mix = (from: number, to: number) => number

export const earth: Scattering = {
  rayleigh: [0.0058, 0.0135, 0.0331],
  mie: 0.003996,
  mieDirection: 0.8,
  ozone: 1,
  ground: [0.08, 0.065, 0.052],
}

export function blendFog(from: FogFields, to: FogFields, mix: Mix): FogFields {
  return {
    scatter: mix(from.scatter ?? 0, to.scatter ?? 0),
    forward: mix(from.forward ?? 0, to.forward ?? 0),
    reach: mix(from.reach ?? 160, to.reach ?? 160),
  }
}

export function interpolation(share: number) {
  const mix = (a: number, b: number) => a + (b - a) * share
  type Colour = readonly [number, number, number]
  const colour = (a: Colour, b: Colour): Scattering['rayleigh'] => [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])]
  return { mix, colour }
}

type Weather = AtmosphereFields & { rain: number; time: number }

export function blendWeather(from: Weather, to: Weather, { mix, colour }: ReturnType<typeof interpolation>) {
  const result: AtmosphereFields = {}
  if (from.scattering || to.scattering) {
    const first = from.scattering ?? earth
    const second = to.scattering ?? earth
    result.scattering = {
      rayleigh: colour(first.rayleigh, second.rayleigh),
      mie: mix(first.mie, second.mie),
      mieDirection: mix(first.mieDirection, second.mieDirection),
      ozone: mix(first.ozone, second.ozone),
      ground: colour(first.ground, second.ground),
    }
  }
  if (from.clock && to.clock) {
    const first = from.clock
    const second = to.clock
    const delta = ((second.north - first.north + 540) % 360) - 180
    result.clock = {
      latitude: mix(first.latitude, second.latitude),
      day: Math.round(mix(first.day, second.day)),
      north: (first.north + mix(0, delta) + 360) % 360,
    }
  } else if (from.clock || to.clock) result.clock = from.clock ?? to.clock
  if (from.clouds || to.clouds) {
    const first = from.clouds ?? to.clouds!
    const second = to.clouds ?? first
    result.clouds = {
      cover: mix(from.clouds?.cover ?? 0, to.clouds?.cover ?? 0),
      base: mix(first.base, second.base),
      thickness: mix(first.thickness, second.thickness),
      density: mix(first.density, second.density),
      shadow: mix(first.shadow, second.shadow),
    }
  }
  if (from.snow !== undefined || to.snow !== undefined) result.snow = mix(from.snow ?? 0, to.snow ?? 0)
  if (from.wetness !== undefined || to.wetness !== undefined)
    result.wetness = mix(from.wetness ?? from.rain, to.wetness ?? to.rain)
  // Clock keys can cross midnight. Keep an explicit 0 to 24 sweep and ordinary preset times linear.
  const span = to.time - from.time
  const overnight = result.clock && Math.abs(span) > 12 && Math.abs(span) < 24
  const time = overnight ? (mix(from.time, to.time - Math.sign(span) * 24) + 24) % 24 : mix(from.time, to.time)
  return { ...result, time }
}
