import { clamp } from '@automataframework/core'
export type Mood3D = 'day' | 'dusk' | 'night' | 'rain' | 'fog'
export type GradeControl3D =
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
  | 'sharpness'
export type Grade3D = Partial<Record<GradeControl3D, number>>
export const filters3D = {
  natural: {},
  vivid: { vibrance: 0.36, contrast: 0.12, brilliance: 0.28 },
  warm: { temperature: 0.32, tint: 0.06 },
  cool: { temperature: -0.32 },
  dramatic: { contrast: 0.36, shadows: -0.28, highlights: -0.2 },
  noir: { saturation: -1, contrast: 0.32 },
} satisfies Record<string, Grade3D>
export type Filter3D = keyof typeof filters3D
export const moodGrades3D: Record<Mood3D, { filter: Filter3D; grade: Grade3D }> = {
  day: { filter: 'natural', grade: {} },
  dusk: { filter: 'warm', grade: { exposure: -0.45, brilliance: 0.38, vibrance: 0.24 } },
  night: { filter: 'cool', grade: { exposure: -1.9, temperature: -0.72, contrast: 0.16 } },
  rain: { filter: 'dramatic', grade: { exposure: -0.6, saturation: -0.34, temperature: -0.3 } },
  fog: { filter: 'natural', grade: { brilliance: 0.5, saturation: -0.45 } },
}
export type GradeOptions3D = { exposure?: number; toneMap?: 'ACES' | 'AgX'; lessMotion?: boolean; time?: number }
const signed = (value = 0) => clamp(value, -1, 1)
export function gradeData3D(g: Grade3D, options: GradeOptions3D = {}, into: Float32Array = new Float32Array(20)) {
  into.set([
    2 ** (g.exposure ?? 0) * (options.exposure ?? 1),
    signed(g.brilliance),
    signed(g.contrast),
    signed(g.highlights),
    signed(g.shadows),
    signed(g.whites),
    signed(g.blacks),
    signed(g.temperature),
    signed(g.tint),
    signed(g.vibrance),
    signed(g.saturation),
    g.lift ?? 0,
    1 / Math.max(0.01, g.gamma ?? 1),
    g.gain ?? 1,
    clamp(g.vignette ?? 0),
    options.lessMotion ? 0 : clamp(g.grain ?? 0),
    Number(options.toneMap === 'AgX'),
    options.time ?? 0,
    clamp(g.sharpness ?? 0.24),
    0,
  ])
  return into
}
