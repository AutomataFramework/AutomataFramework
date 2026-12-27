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
export function adaptLook3D(
  look: LookSettings,
  level: QualityLevel,
  lessMotion: boolean,
  files?: Appearance,
  weather?: { id: string; strength: number },
) {
  function find(id: string) {
    const air = files?.atmospheres.get(id) ?? (Object.hasOwn(atmospherePresets, id) ? atmospherePresets[id] : undefined)
    if (!air) throw Error('Unknown atmosphere ' + id)
    return air
  }
  const from = find(look.atmosphere)
  const to = weather ? find(weather.id) : from
  const air = weather ? blendAtmosphere(from, to, weather.strength) : from
  const key = weather
    ? { from: from.lightKey ?? '', to: to.lightKey ?? '', mix: weather.strength }
    : (from.lightKey ?? '')
  return { look, air, key, passes: look.passes[level], grade: gradeOf(look, air), lessMotion }
}
export type FrameLook3D = ReturnType<typeof adaptLook3D>
