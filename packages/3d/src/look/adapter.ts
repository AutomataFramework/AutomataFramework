import { resolveGrade } from '../appearance/weather.ts'
import { sunDirection } from '../sky/clock/sun.ts'
import { puddleClock } from './weather/clock.ts'
import type { PassSettings } from '../appearance/types.ts'
/** Records a render setting reduced from its requested value. */
export type LoweredPass = {
  readonly pass: keyof PassSettings | 'lighting' | (string & {})
  readonly from: number | boolean | string
  readonly to: number | boolean | string
  readonly reason: string
}
import {
  atmospherePresets,
  blendAtmosphere,
  gradeOf,
  type Atmosphere,
  type LookSettings,
} from './appearance-settings.ts'
import type { QualityLevel } from '@automataframework/core'
export type Appearance = { looks: Map<string, LookSettings>; atmospheres: Map<string, Atmosphere> }

function liveAtmosphere(from: Atmosphere, to: Atmosphere, strength: number): Atmosphere {
  const air = blendAtmosphere(from, to, strength)
  if (!air.clock || !air.sun) return air
  return { ...air, sun: { ...air.sun, direction3D: sunDirection(air.time, air.clock) } }
}

export function adaptLook3D(
  look: LookSettings,
  level: QualityLevel,
  lessMotion: boolean,
  files?: Appearance,
  weather?: { id: string; strength: number },
  clock = puddleClock(),
) {
  function find(id: string) {
    const air = files?.atmospheres.get(id) ?? (Object.hasOwn(atmospherePresets, id) ? atmospherePresets[id] : undefined)
    if (!air) throw Error('Unknown atmosphere ' + id)
    return air
  }
  const from = find(look.atmosphere)
  const to = weather ? find(weather.id) : from
  const air = liveAtmosphere(from, to, weather?.strength ?? 0)
  const key = weather
    ? { from: from.lightKey ?? '', to: to.lightKey ?? '', mix: weather.strength }
    : (from.lightKey ?? '')
  const sample = clock.sample(air.rain)
  return {
    look,
    level,
    air,
    key,
    passes: look.passes[level],
    grade: resolveGrade(gradeOf(look, air)),
    lessMotion,
    get grown() {
      return sample.grown
    },
    get still() {
      return sample.still
    },
    get seconds() {
      return sample.seconds
    },
  }
}
export type FrameLook3D = ReturnType<typeof adaptLook3D>
