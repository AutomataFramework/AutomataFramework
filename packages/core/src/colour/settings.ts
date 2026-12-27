import { z } from 'zod'
import type { GradeControl } from './grade.ts'
import { field } from '../fields/field.ts'
const number = z.number()
const share = number.min(0).max(1)
const signed = number.min(-1).max(1)
const control = (label: string, range = signed) => field(range.optional(), { label, unitless: 'Grade control' })
/** Validates colour grading settings. */
export const gradeSchema = z.strictObject({
  deband: field(z.boolean().optional(), { label: 'Deband' }),
  exposure: control('Exposure', number),
  brilliance: control('Brilliance'),
  contrast: control('Contrast'),
  highlights: control('Highlights'),
  shadows: control('Shadows'),
  whites: control('Whites'),
  blacks: control('Blacks'),
  temperature: control('Temperature'),
  tint: control('Tint'),
  vibrance: control('Vibrance'),
  saturation: control('Saturation'),
  lift: control('Lift', number),
  gamma: control('Gamma', number.min(0.01)),
  gain: control('Gain', number),
  vignette: control('Vignette', share),
  grain: control('Grain', share),
  sharpness: control('Sharpness', share),
} satisfies Record<GradeControl | 'deband', z.ZodType>)
