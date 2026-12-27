import { contentValue } from '@automataframework/core'
import { look, atmosphere } from '../appearance/schema.ts'
import { files } from '../look-presets/files.ts'
import { skies } from '../atmospheres/files.ts'
import type { LookSettings, Atmosphere } from '../appearance/types.ts'

export { look, atmosphere }
export type * from '../appearance/types.ts'
export { qualityPresets } from '../appearance/passes.ts'
export { blendAtmosphere, gradeOf } from '../appearance/weather.ts'

function freeze<Value>(value: Value): Value {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
/** Names a built-in set of look settings. */
export type LookPreset = keyof typeof files
/** Specifies overrides for a look preset. */
export type LookChanges = Partial<LookSettings>
/** Lists built-in rendering looks. */
export const lookPresets = freeze(
  Object.fromEntries(Object.entries(files).map(([name, file]) => [name, contentValue(look, file)])),
) as Readonly<Record<LookPreset, LookSettings>>
/** Lists built-in atmospheric settings. */
export const atmospherePresets: Readonly<Record<string, Atmosphere>> = freeze(
  Object.fromEntries(skies.map((file) => [file.id, contentValue(atmosphere, file)])),
)

/**
 * Combines a base look and its overrides.
 * @param base - Starting look.
 * @param changes - Settings to override.
 */
export function lookSettings(base: LookPreset | LookSettings, changes: LookChanges = {}): LookSettings {
  if (typeof base === 'string' && !Object.hasOwn(lookPresets, base)) throw RangeError('Unknown look preset ' + base)
  const initial = typeof base === 'string' ? lookPresets[base] : base
  return freeze(look.schema.parse({ ...initial, ...changes }))
}
