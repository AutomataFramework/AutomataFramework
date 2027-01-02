import { clamp } from '@automataframework/core'
import type { GradeControl, GradeSettings } from '@automataframework/core'
import type { Atmosphere, LookSettings } from './types.ts'
import { attachment } from '../geometry/attachment.ts'
import { blendFog, blendWeather, interpolation } from '../sky/clock/blend.ts'

/**
 * Applies the look's grade overrides to atmospheric settings unless grading is disabled.
 * @param look - Look containing the grade filter.
 * @param air - Atmospheric grading inputs.
 */
export function gradeOf(look: LookSettings, air: Atmosphere): Atmosphere['grade'] {
  const entry = look.filters.find((filter) => filter.name === 'grade')
  if (entry && !entry.on) return { sharpness: 0 }
  return { ...air.grade, ...(entry?.settings as Atmosphere['grade']) }
}

export function resolveGrade({ deband, ...grade }: Atmosphere['grade']): GradeSettings & { strongDeband?: boolean } {
  if (deband === undefined) return grade
  return { ...grade, deband: !!deband && deband !== 'off', ...(deband === 'strong' && { strongDeband: true }) }
}

/** Advances the presentation-only puddle coverage after a frame. */
export function grow(previous: number, rain: number, seconds: number) {
  return clamp(previous + Math.max(0, seconds) * (rain > 0 ? 1 / 90 : -1 / 240))
}

type Environment = NonNullable<Atmosphere['environment']>
export const copyEnvironment = attachment<Environment, (destination: Environment) => void>()

const neutral: GradeSettings = { gamma: 1, gain: 1, sharpness: 0.24 }
/**
 * Interpolates two atmospheres with a clamped blend factor.
 * @param from - Starting atmosphere.
 * @param to - Destination atmosphere.
 * @param strength - Share of the destination from zero to one.
 * @returns The original endpoint or a blend retaining the starting light key.
 */
export function blendAtmosphere(from: Atmosphere, to: Atmosphere, strength: number): Atmosphere {
  const share = clamp(strength)
  if (share === 0) return from
  if (share === 1) return to
  const blend = interpolation(share)
  const { mix, colour } = blend
  const grade: Partial<Record<GradeControl, number>> & Pick<Atmosphere['grade'], 'deband'> = {}
  const deband = (share < 0.5 ? from : to).grade.deband
  if (deband !== undefined) grade.deband = deband
  for (const key of Object.keys({ ...from.grade, ...to.grade }) as (GradeControl | 'deband')[]) {
    if (key === 'deband') continue
    const fallback = neutral[key] ?? 0
    grade[key] = mix(from.grade[key] ?? fallback, to.grade[key] ?? fallback)
  }
  const gains = { ...from.gains }
  for (const key of Object.keys(gains) as (keyof typeof gains)[]) gains[key] = mix(from.gains[key], to.gains[key])
  const { environment: first, ...air } = from
  const second = to.environment
  let environment = share < 0.5 ? first : second
  if (first && second && first.map === second.map) {
    const start = first.turn ?? 0
    const delta = (((second.turn ?? 0) - start + 540) % 360) - 180
    environment = {
      map: first.map,
      strength: mix(first.strength ?? 1, second.strength ?? 1),
      turn: (start + mix(0, delta) + 360) % 360,
    }
    const copy = copyEnvironment.get(first) ?? copyEnvironment.get(second)
    copy?.(environment)
  }
  const sun = blendSun(from.sun, to.sun, mix)
  return {
    ...air,
    ...(environment && { environment }),
    ...blendWeather(from, to, blend),
    sky: {
      top: colour(from.sky.top, to.sky.top),
      horizon: colour(from.sky.horizon, to.sky.horizon),
      ground: colour(from.sky.ground, to.sky.ground),
    },
    fog: {
      ...blendFog(from.fog, to.fog, mix),
      colour: colour(from.fog.colour, to.fog.colour),
      density: mix(from.fog.density, to.fog.density),
      height: mix(from.fog.height, to.fog.height),
      falloff: mix(from.fog.falloff, to.fog.falloff),
    },
    rain: mix(from.rain, to.rain),
    wind: { direction: mix(from.wind.direction, to.wind.direction), speed: mix(from.wind.speed, to.wind.speed) },
    ...(sun && { sun }),
    meter: mix(from.meter, to.meter),
    gains,
    grade,
    figureRim: mix(from.figureRim, to.figureRim),
    daylight: colour(from.daylight ?? [1, 1, 1], to.daylight ?? [1, 1, 1]),
    knee: mix(from.knee ?? 0.3, to.knee ?? 0.3),
    emissiveReflection: mix(from.emissiveReflection ?? 1, to.emissiveReflection ?? 1),
    lowSun: mix(from.lowSun ?? 0, to.lowSun ?? 0),
    ambientStrength: mix(from.ambientStrength ?? 1, to.ambientStrength ?? 1),
  }
}
type Sun = Atmosphere['sun']
function blendSun(from: Sun, to: Sun, mix: (a: number, b: number) => number): Sun {
  const [a, b] = [from ?? to, to ?? from]
  if (!a || !b) return
  const direction3D = { ...a.direction3D }
  for (const key of ['x', 'y', 'z'] as const) direction3D[key] = mix(a.direction3D[key], b.direction3D[key])
  const ambient = (sun: Sun) => (sun ? (sun.ambient ?? clamp(sun.lux / 95000)) : 0)
  const sun = {
    ...a,
    direction3D,
    lux: mix(from?.lux ?? 0, to?.lux ?? 0),
    ambient: mix(ambient(from), ambient(to)),
  }
  if (a.kelvin && b.kelvin) sun.kelvin = mix(a.kelvin, b.kelvin)
  if (a.linearColour && b.linearColour)
    sun.linearColour = a.linearColour.map((value, i) => mix(value, b.linearColour![i]!)) as [number, number, number]
  if (a.shadowRadius || b.shadowRadius) sun.shadowRadius = mix(a.shadowRadius ?? 8, b.shadowRadius ?? 8)
  if (a.flicker && b.flicker)
    sun.flicker = {
      amount: mix(a.flicker.amount, b.flicker.amount),
      speed: mix(a.flicker.speed, b.flicker.speed),
      seed: mix(a.flicker.seed ?? 0, b.flicker.seed ?? 0),
    }
  return sun
}
