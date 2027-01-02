import { resolveGrade } from '../../src/appearance/weather.ts'
import { atmospherePresets as presets, lookPresets, gradeOf } from '../../src/scene.ts'
const names = ['day', 'dusk', 'night', 'rain', 'fog'] as const
function byName<Value>(make: (name: string) => Value) {
  return Object.fromEntries(names.map((name) => [name, make(name)])) as Record<(typeof names)[number], Value>
}
export function filmFor(name: string) {
  const { fog, figureRim, gains, meter, grade } = presets[name]!
  return { fog, figureRim, lighting: { ...gains, lux: meter }, grade: resolveGrade(grade) }
}
export const films = byName(filmFor)
export const suns = byName((name) => {
  const { direction3D, kelvin, lux, ambient } = presets[name]!.sun!
  return { direction: direction3D, kelvin: kelvin!, lux, ambient: ambient! }
})
const filters = ['natural', 'vivid', 'warm', 'cool', 'dramatic', 'noir'] as const
export const grades = Object.fromEntries(
  filters.map((name) => [name, resolveGrade(gradeOf(lookPresets[name], presets.day!))]),
)
