import { contentValue } from '@automataframework/core'
import { look3D, atmosphere3D } from '../appearance/schema.ts'
import { files } from '../look-presets/files.ts'
import { skies } from '../atmospheres/files.ts'
import type { LookSettings3D, Atmosphere3D } from '../appearance/types.ts'

export { look3D, atmosphere3D }
export type * from '../appearance/types.ts'
export { qualityPresets3D } from '../appearance/passes.ts'
export { blendAtmosphere3D, gradeOf3D } from '../appearance/weather.ts'

function freeze<Value>(value: Value): Value {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
export type LookPreset3D = keyof typeof files
export type LookChanges3D = Partial<LookSettings3D>
export const lookPresets3D = freeze(
  Object.fromEntries(Object.entries(files).map(([name, file]) => [name, contentValue(look3D, file)])),
) as Readonly<Record<LookPreset3D, LookSettings3D>>
export const atmospherePresets3D: Readonly<Record<string, Atmosphere3D>> = freeze(
  Object.fromEntries(skies.map((file) => [file.id, contentValue(atmosphere3D, file)])),
)

export function lookSettings3D(base: LookPreset3D | LookSettings3D, changes: LookChanges3D = {}): LookSettings3D {
  if (typeof base === 'string' && !Object.hasOwn(lookPresets3D, base)) throw RangeError('Unknown look preset ' + base)
  const initial = typeof base === 'string' ? lookPresets3D[base] : base
  return freeze(look3D.schema.parse({ ...initial, ...changes }))
}
