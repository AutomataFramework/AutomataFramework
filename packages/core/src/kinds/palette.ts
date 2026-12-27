import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope } from '../fields/shapes.ts'
import { kind } from './kind.ts'

export const paletteList = z
  .array(field(z.string().regex(/^#[0-9a-f]{6}$/i), { label: 'Colour', control: 'colour' }))
  .min(1)
const schema = z.strictObject({
  ...envelope('palette', 1, z.string().regex(/^[a-z][a-z0-9-]*$/)),
  colours: paletteList,
})
/** Defines a named collection of colours. */
export type Palette = z.infer<typeof schema>
/** Validates palette resources. */
export const palette = kind({ name: 'palette', format: 1, path: 'content/{id}.json', schema })
