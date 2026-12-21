import { filters3D, gradeData3D, moodGrades3D, type Grade3D, type Mood3D } from '@automataframework/3d/scene'
import type { HeightFog3D } from '../height-fog/fog.ts'
function mood(name: Mood3D, density: number, colour: HeightFog3D['colour'], falloff = 0.55, figureRim = 0) {
  return { ...moodGrades3D[name], figureRim, fog: { density, colour, falloff } }
}
export const moods3D = {
  day: mood('day', 0, [0.58, 0.74, 0.96]),
  dusk: mood('dusk', 0.065, [1, 0.37, 0.18]),
  night: mood('night', 0.11, [0.05, 0.12, 0.36], 0.55, 0.7),
  rain: mood('rain', 0.16, [0.19, 0.29, 0.36]),
  fog: mood('fog', 0.35, [0.47, 0.59, 0.68], 1.65),
}
export type Film3D = {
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
  gradeData3D(g, { ...film, exposure }, data)
  data.set(
    [Number(film.manualEV100 !== undefined), ...fog.colour, Math.max(0, fog.density), Math.max(0, fog.falloff)],
    19,
  )
  return data
}
