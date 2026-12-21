import { lightingMoods3D } from '../exposure/moods.ts'
import { filters3D, gradeData3D, moodGrades3D, type Grade3D, type Mood3D } from '@automataframework/3d/scene'
import type { HeightFog3D } from '../height-fog/fog.ts'
function mood(name: Mood3D, density: number, colour: HeightFog3D['colour'], falloff = 0.55, figureRim = 0) {
  return { lighting: lightingMoods3D[name], ...moodGrades3D[name], figureRim, fog: { density, colour, falloff } }
}
export const moods3D = {
  day: mood('day', 0, [0.58, 0.74, 0.96]),
  dusk: mood('dusk', 0.024, [0.42, 0.2, 0.12]),
  night: mood('night', 0.04, [0.022, 0.055, 0.16], 0.55, 0.08),
  rain: mood('rain', 0.16, [0.19, 0.29, 0.36]),
  fog: mood('fog', 0.21, [0.36, 0.46, 0.54], 1.65),
}
export type Film3D = {
  lighting?: (typeof lightingMoods3D)[keyof typeof lightingMoods3D]
  exterior?: boolean
  figureRim?: number
  grade?: Grade3D
  filter?: keyof typeof filters3D
  fog?: HeightFog3D
  toneMap?: 'ACES' | 'AgX'
  lessMotion?: boolean
  time?: number
  manualEV100?: number
  jitter?: boolean
}
// Vectors 0–4 grade and lens, 5–6 fog and viewport, 7 eye, 8–11 clip transform, 12–13 water, 14.xy NDC jitter.
export function filmData3D(film: Film3D = {}, exposure = 1) {
  const g: Grade3D = { ...filters3D[film.filter ?? 'natural'], ...film.grade }
  const fog = film.fog ?? moods3D.day.fog
  const data = new Float32Array(64)
  if (film.exterior && film.lighting === lightingMoods3D.day) g.temperature ??= 0.11
  gradeData3D(g, { ...film, exposure }, data)
  data.set(
    [Number(film.manualEV100 !== undefined), ...fog.colour, Math.max(0, fog.density), Math.max(0, fog.falloff)],
    19,
  )
  const { emission = 1, bloom = 0.34, bounce = 0 } = film.lighting ?? {}
  data.set([emission, bloom, bounce], 58)
  return data
}
