import { lightingMoods3D } from '../exposure/moods.ts'
import { clamp } from '@automataframework/core'
import type { HeightFog3D } from '../height-fog/fog.ts'
export type Grade3D = Partial<
  Record<
    | 'exposure'
    | 'brilliance'
    | 'contrast'
    | 'highlights'
    | 'shadows'
    | 'whites'
    | 'blacks'
    | 'temperature'
    | 'tint'
    | 'vibrance'
    | 'saturation'
    | 'lift'
    | 'gamma'
    | 'gain'
    | 'vignette'
    | 'grain'
    | 'sharpness',
    number
  >
>
export const filters3D = {
  natural: {},
  vivid: { vibrance: 0.36, contrast: 0.12, brilliance: 0.28 },
  warm: { temperature: 0.32, tint: 0.06 },
  cool: { temperature: -0.32 },
  dramatic: { contrast: 0.36, shadows: -0.28, highlights: -0.2 },
  noir: { saturation: -1, contrast: 0.32 },
} satisfies Record<string, Grade3D>
function mood(
  name: keyof typeof lightingMoods3D,
  filter: keyof typeof filters3D,
  grade: Grade3D,
  density: number,
  colour: HeightFog3D['colour'],
  falloff = 0.55,
  figureRim = 0,
) {
  return { lighting: lightingMoods3D[name], filter, grade, figureRim, fog: { density, colour, falloff } }
}
export const moods3D = {
  day: mood('day', 'natural', {}, 0, [0.58, 0.74, 0.96]),
  dusk: mood('dusk', 'warm', { exposure: -0.45, brilliance: 0.38, vibrance: 0.24 }, 0.024, [0.42, 0.2, 0.12]),
  night: mood('night', 'natural', { exposure: -1.9, lift: 0.02 }, 0.04, [0.022, 0.055, 0.16], 0.55, 0.08),
  rain: mood('rain', 'dramatic', { exposure: -0.6, saturation: -0.34, temperature: -0.3 }, 0.16, [0.19, 0.29, 0.36]),
  fog: mood('fog', 'natural', { brilliance: 0.5, saturation: -0.45 }, 0.21, [0.36, 0.46, 0.54], 1.65),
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
const unit = (value = 0) => clamp(value, -1, 1)
// Vectors 0–4 grade and lens, 5–6 fog and viewport, 7 eye, 8–11 clip transform, 12–13 water, 14.xy NDC jitter.
export function filmData3D(film: Film3D = {}, exposure = 1) {
  const g: Grade3D = { ...filters3D[film.filter ?? 'natural'], ...film.grade }
  const fog = film.fog ?? moods3D.day.fog
  const data = new Float32Array(64)
  data.set([
    2 ** (g.exposure ?? 0) * exposure,
    unit(g.brilliance),
    unit(g.contrast),
    unit(g.highlights),
    unit(g.shadows),
    unit(g.whites),
    unit(g.blacks),
    unit(g.temperature ?? (film.exterior && film.lighting === lightingMoods3D.day ? 0.11 : 0)),
    unit(g.tint),
    unit(g.vibrance),
    unit(g.saturation),
    g.lift ?? 0,
    1 / Math.max(0.01, g.gamma ?? 1),
    g.gain ?? 1,
    Math.max(0, unit(g.vignette)),
    film.lessMotion ? 0 : Math.max(0, unit(g.grain)),
    Number(film.toneMap === 'AgX'),
    film.time ?? 0,
    Math.max(0, unit(g.sharpness ?? 0.24)),
    Number(film.manualEV100 !== undefined),
    ...fog.colour,
    Math.max(0, fog.density),
    Math.max(0, fog.falloff),
  ])
  const { emission = 1, bloom = 0.34, bounce = 0 } = film.lighting ?? {}
  data.set([emission, bloom, bounce], 58)
  return data
}
