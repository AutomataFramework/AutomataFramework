import {
  atmospherePresets3D,
  blendAtmosphere3D,
  gradeOf3D,
  type Atmosphere3D,
  type LookSettings3D,
} from '../look/appearance-settings.ts'
import type { QualityLevel } from '@automataframework/core'
export type Appearance3D = { looks: Map<string, LookSettings3D>; atmospheres: Map<string, Atmosphere3D> }
export function adaptLook3D(
  look: LookSettings3D,
  level: QualityLevel,
  lessMotion: boolean,
  files?: Appearance3D,
  weather?: { id: string; strength: number },
) {
  function find(id: string) {
    const air =
      files?.atmospheres.get(id) ?? (Object.hasOwn(atmospherePresets3D, id) ? atmospherePresets3D[id] : undefined)
    if (!air) throw Error('Unknown atmosphere ' + id)
    return air
  }
  const from = find(look.atmosphere)
  const to = weather ? find(weather.id) : from
  const air = weather ? blendAtmosphere3D(from, to, weather.strength) : from
  const key = weather
    ? { from: from.lightKey ?? '', to: to.lightKey ?? '', mix: weather.strength }
    : (from.lightKey ?? '')
  return { look, air, key, passes: look.passes[level], grade: gradeOf3D(look, air), lessMotion }
}
export type FrameLook3D = ReturnType<typeof adaptLook3D>
