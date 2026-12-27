import { clamp } from '../numbers/numbers.ts'
import type { GradeSettings } from './grade.ts'
/** Provides overrides for colour grading. */
export type GradeOptions = {
  exposure?: number
  toneMap?: 'none' | 'ACES' | 'AgX'
  lessMotion?: boolean
  time?: number
}
const signed = (value = 0) => clamp(value, -1, 1)
/**
 * Packs grading controls into a float buffer.
 * @param g - Grade settings to encode.
 * @param options - Grading overrides.
 * @param into - Destination buffer.
 */
export function gradeData(g: GradeSettings, options: GradeOptions = {}, into: Float32Array = new Float32Array(20)) {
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
    options.toneMap === 'none' ? -1 : Number(options.toneMap === 'AgX'),
    options.time ?? 0,
    clamp(g.sharpness ?? 0.24),
    0,
  ])
  return into
}
