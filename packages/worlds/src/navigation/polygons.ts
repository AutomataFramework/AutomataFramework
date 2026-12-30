import { z } from 'zod'

const tile = z
  .object({
    vertices: z.array(z.number()).refine((values) => values.length % 3 === 0),
    polys: z.array(z.object({ vertices: z.array(z.int().nonnegative()).min(3) })),
  })
  .refine(({ vertices, polys }) =>
    polys.every((polygon) => polygon.vertices.every((index) => index * 3 < vertices.length)),
  )

export const navigationFile = z.object({
  format: z.literal(1),
  mesh: z.object({ tiles: z.record(z.string(), tile) }),
})
