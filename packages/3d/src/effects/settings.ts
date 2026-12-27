import { readContent } from '@automataframework/core'
import { effectKinds, type EffectFile } from './schema.ts'

function rgb(color = '#ffffff') {
  const value = Number.parseInt(color.slice(1), 16)
  return { red: (value >> 16) / 255, green: ((value >> 8) & 255) / 255, blue: (value & 255) / 255 }
}
type Lighting = NonNullable<EffectFile['lightings']>[string]
function lighting(value: Lighting) {
  const direction3D = value.direction3D ?? { x: 0.42, y: 0.82, z: 0.38 }
  if (value.mode === 'retro')
    return { mode: value.mode, direction3D, level: value.level ?? 0.38, sun: value.sun ?? 1, tint: rgb(value.tint) }
  const { mode, ambient = 0.1, sun = 0, sunColor } = value
  return { mode, direction3D, ambient, sun, sunColor: rgb(sunColor) }
}

/**
 * Keys are source filenames, so a duplicate can point to both definitions.
 * @param files - Content files keyed by path.
 */
export function readEffects(files: Readonly<Record<string, unknown>>) {
  const sources = Object.entries(files).map(([path, data]) => {
    const read = readContent(effectKinds.effects3D, data)
    if (!read.ok) throw new Error(path + ': ' + read.problems[0]!.message)
    return { path, file: read.value }
  })
  function merge<Entry, Setting>(
    select: (file: EffectFile) => Record<string, Entry> | undefined,
    label: string,
    resolve: (value: Entry) => Setting,
  ) {
    const settings: Record<string, Setting> = {}
    const paths = new Map<string, string>()
    for (const { path, file } of sources) {
      const entries = select(file)
      if (!entries) continue
      for (const name of Object.keys(entries)) {
        const first = paths.get(name)
        if (first !== undefined)
          throw new Error(
            'Two effects files define the ' + label + ' "' + name + '": ' + first + ' and ' + path + '. Rename one.',
          )
        paths.set(name, path)
        settings[name] = resolve(entries[name]!)
      }
    }
    return settings
  }
  return {
    materials: merge(
      (file) => file.materials,
      'material',
      ({ color, glow = 0, shine = 0 }) => ({ color: rgb(color), glow, shine }),
    ),
    lightings: merge((file) => file.lightings, 'lighting', lighting),
    lamps: merge(
      (file) => file.lamps,
      'lamp',
      (value) => ({
        kind: value.kind ?? 'point',
        strength: value.strength ?? 1,
        radius: value.radius ?? 6,
        cone: value.cone ?? 30,
        flicker: value.flicker ?? 0,
        color: rgb(value.color),
      }),
    ),
    grades: merge(
      (file) => file.grades,
      'grade',
      (value) => ({
        saturation: value.saturation ?? 1,
        contrast: value.contrast ?? 1,
        litLift: value.litLift ?? 0,
        gain: rgb(value.gain),
        lift: rgb(value.lift ?? '#000000'),
      }),
    ),
    screens: merge(
      (file) => file.screens,
      'screen',
      (value) => ({
        grain: value.grain ?? 0,
        dither: value.dither ?? 0,
        scanlines: value.scanlines ?? 0,
        scanlineRows: value.scanlineRows ?? 1,
      }),
    ),
    levels: merge(
      (file) => file.levels,
      'level',
      (value) => value,
    ),
  }
}
/** Holds the effect presets loaded from content files. */
export type EffectSettings = ReturnType<typeof readEffects>
