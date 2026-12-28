import { z } from 'zod'
import { field } from '../../fields/field.ts'
import type { ScreenFilter } from '../../view/filters.ts'
import { colourMatrix } from '../shaders/colour-matrix.ts'

const row = z.tuple([z.number(), z.number(), z.number(), z.number()])
const schema = z.strictObject({
  rows: field(z.tuple([row, row, row]), { label: 'Colour matrix' }),
  exposure: field(z.number().min(-2).max(2).default(0), { label: 'Exposure', unit: 'stop' }),
})

/** Applies exposure in stops, then three rows of red, green, blue and a constant bias. */
export const colourMatrixFilter: ScreenFilter = {
  name: 'colourMatrix',
  space: 'scene',
  settings: { name: 'colourMatrix', schema, format: 1, path: 'filters/colourMatrix' },
  shader: colourMatrix,
  uniforms(value) {
    const { rows, exposure = 0 } = value as z.infer<typeof schema>
    return new Float32Array([...rows[0], ...rows[1], ...rows[2], exposure])
  },
}
