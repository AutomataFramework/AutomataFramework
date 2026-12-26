import { z } from 'zod'
import { classes } from './classes.ts'
const flag = z.boolean().optional()
const path = /^intake\/(?:[\w-]+\/)*[\w.-]+\.(png|jpe?g|webp)$/i
export const pictureInput = z.object({
  file: z.string().refine((value) => value.split(',').every((item) => path.test(item))),
  id: z.string().regex(/^[\w-]+$/),
  class: z.enum(classes),
  fit: flag,
  tiling: flag,
  flipGreen: flag,
  'flip-green': flag,
  vintage: flag,
  palette: z.string().min(1).optional(),
})
