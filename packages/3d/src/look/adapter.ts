import { resolveGrade } from '../appearance/weather.ts'
import { resolveAtmosphere } from '../atmosphere-views/resolve.ts'
import { atmosphereVolumes } from '../atmosphere-views/volumes.ts'
import type { ResolvedScene } from '../scene/resolve.ts'
import type { Shot } from '../cameras/camera.ts'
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
type Fit = { passes: PassSettings; lowered: readonly LoweredPass[] }
export function motionPreference(result: Fit, lessMotion: boolean): Fit {
  const from = result.passes.motionBlur
  if (!lessMotion || from === 'off') return result
  const reason = 'Less motion disables motion blur.'
  return {
    passes: { ...result.passes, motionBlur: 'off' },
    lowered: [...result.lowered, { pass: 'motionBlur', from, to: 'off', reason }],
  }
}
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
  const sample = clock.sample(air.wetness ?? air.rain)
  const frame = {
    named: false,
    atCamera(shot: Shot, scene?: ResolvedScene) {
      const named = shot.atmosphere && find(shot.atmosphere)
      const start = named ? liveAtmosphere(named, named, 0) : air
      const volumes = atmosphereVolumes(scene, find)
      const next = volumes.length ? resolveAtmosphere(start, volumes, shot.position3D) : start
      if (frame.air === next && frame.named === !!named) return false
      frame.named = !!named
      frame.air = next
      frame.grade = resolveGrade(gradeOf(look, next))
      frame.key = named ? (named.lightKey ?? '') : key
      return true
    },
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
  return frame
}
export type FrameLook3D = ReturnType<typeof adaptLook3D>
