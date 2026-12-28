import type { GradeSettings } from '../../colour/grade.ts'
import { z } from 'zod'
import { gradeData } from '../../colour/film.ts'
import { gradeSchema } from '../../colour/settings.ts'
import { grade } from '../shaders/grade.ts'
import { tone } from '../shaders/colour.ts'
import { crtScreen, lcdScreen } from '../shaders/display.ts'
import type { ScreenFilter } from '../../view/filters.ts'

export { colourMatrixFilter } from './matrix.ts'

const share = z.number().min(0).max(1).optional()
const crt = z.strictObject({
  beam: z.number().min(0.1).max(1).optional(),
  scanlines: share,
  mask: share,
  warp: share,
  glow: share,
})
const lcd = z.strictObject({ mask: share, grid: share, persistence: share })
const settings = (name: string, schema: z.ZodType) => ({ name, schema, format: 1, path: 'filters/' + name })

/** Applies colour grading to the rendered picture. */
export const gradeFilter: ScreenFilter & { readonly tone: typeof tone } = {
  name: 'grade',
  space: 'scene',
  settings: settings('grade', gradeSchema),
  shader: grade,
  tone,
  features(value) {
    const { sharpness, deband } = value as GradeSettings
    return [...(sharpness ? ['SHARPEN'] : []), ...(deband ? ['DEBAND'] : [])]
  },
  safe(value, access) {
    return access.lessMotion || access.lessFlashing ? { ...(value as GradeSettings), grain: 0 } : value
  },
  uniforms(value, frame) {
    return gradeData(
      { sharpness: 0, ...(value as GradeSettings) },
      { toneMap: 'none', time: frame.milliseconds / 1000 },
    )
  },
}
/** Simulates a cathode-ray display. */
export const crtFilter: ScreenFilter = {
  name: 'crt',
  space: 'display',
  settings: settings('crt', crt),
  shader: crtScreen,
  safe(value, { lessMotion, lessFlashing }) {
    return {
      ...(value as Record<string, number>),
      ...(lessMotion && { warp: 0 }),
      ...(lessFlashing && { scanlines: 0, mask: 0, glow: 0 }),
    }
  },
  uniforms(value) {
    const { beam = 0.27, scanlines = 0.48, mask = 0.16, warp = 0.035, glow = 0.13 } = crt.parse(value)
    return new Float32Array([beam, scanlines, mask, warp, glow])
  },
}
/** Applies a liquid-crystal display effect. */
export const lcdFilter: ScreenFilter = {
  name: 'lcd',
  space: 'display',
  settings: settings('lcd', lcd),
  shader: lcdScreen,
  safe(value, { lessMotion, lessFlashing }) {
    return {
      ...(value as Record<string, number>),
      ...((lessMotion || lessFlashing) && { persistence: 0 }),
      ...(lessFlashing && { mask: 0, grid: 0 }),
    }
  },
  uniforms(value) {
    const { mask = 0.15, grid = 0.12, persistence = 0.08 } = lcd.parse(value)
    return new Float32Array([mask, grid, persistence, 0])
  },
}
