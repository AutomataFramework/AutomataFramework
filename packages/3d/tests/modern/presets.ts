import { atmospherePresets3D as presets, lookPresets3D, gradeOf3D } from '../../src/scene.ts'
const names = ['day', 'dusk', 'night', 'rain', 'fog'] as const
function byName<Value>(make: (name: string) => Value) {
  return Object.fromEntries(names.map((name) => [name, make(name)])) as Record<(typeof names)[number], Value>
}
export function filmFor(name: string) {
  const { fog, figureRim, gains, meter, grade } = presets[name]!
  return { fog, figureRim, lighting: { ...gains, lux: meter }, grade }
}
export const films = byName(filmFor)
export const suns = byName((name) => {
  const { direction3D, kelvin, lux, ambient } = presets[name]!.sun!
  return { direction: direction3D, kelvin: kelvin!, lux, ambient: ambient! }
})
const filters = ['natural', 'vivid', 'warm', 'cool', 'dramatic', 'noir'] as const
export const grades = Object.fromEntries(filters.map((name) => [name, gradeOf3D(lookPresets3D[name], presets.day!)]))
