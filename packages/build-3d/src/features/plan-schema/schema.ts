import { z } from 'zod'
import { crosses2D, insideLoop, loopsMeet, signedArea2D } from './loops.ts'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const number = z.number()
const point = z.tuple([number, number])
const position = z.tuple([number, number, number])
const surface = z.strictObject({ material: id, condition: z.enum(['pristine', 'weathered', 'worn']).optional() })
const loop = z.array(point).min(3)
const sector = z
  .strictObject({
    id,
    region: id,
    use: z.enum(['outside', 'interior', 'roofed']),
    walkable: z.boolean(),
    loop2D: loop,
    holes2D: z.array(loop).optional(),
    floor: number,
    ceiling: number,
    floorSlope2D: point.optional(),
    ceilingSlope2D: point.optional(),
    surfaces: z.strictObject({
      floor: surface,
      ceiling: surface.optional(),
      walls: surface.extend({ fade: z.boolean().optional() }),
    }),
  })
  .superRefine(({ loop2D, holes2D = [] }, context) => {
    for (const [index, ring] of [loop2D, ...holes2D].entries()) {
      if (ring.length < 3) continue
      const path = index === 0 ? ['loop2D'] : ['holes2D', index - 1]
      function issue(message: string, fix: string) {
        context.addIssue({ code: 'custom', path, message, params: { fix, sentence: true } })
      }
      if (crosses2D(ring))
        issue('The loop crosses itself.', 'Move the points so only neighbouring edges meet at their ends.')
      else if ((index === 0 ? 1 : -1) * signedArea2D(ring) <= 0)
        issue(
          'The loop runs the wrong way.',
          index === 0 ? 'List the outer points counterclockwise.' : 'List the hole points clockwise.',
        )
      else if (index > 0) {
        if (!insideLoop(loop2D, ring[0]!) || loopsMeet(loop2D, ring))
          issue('The hole leaves the sector.', 'Move the whole hole inside the outer loop.')
        else if (
          holes2D
            .slice(0, index - 1)
            .some((other) => loopsMeet(other, ring) || insideLoop(other, ring[0]!) || insideLoop(ring, other[0]!))
        )
          issue('Two holes overlap.', 'Leave space between holes.')
      }
    }
  })
const opening = z.strictObject({
  id,
  from: id,
  to: id,
  kind: z.enum(['open', 'step', 'door', 'window', 'partition']),
  a2D: point,
  b2D: point,
  sill: number.nonnegative().optional(),
  height: number.positive(),
  fade: z.boolean().optional(),
})
const on = z.string().min(1)
const placement = z
  .strictObject({
    id,
    asset: id,
    moving: z.boolean().optional(),
    sector: id,
    position2D: point,
    position3D: position.optional(),
    camera: z.enum(['world', 'props']).nullable().optional(),
    turn: number.optional(),
    class: z.enum(['prop-small', 'prop', 'prop-large', 'structure', 'tree', 'foliage', 'soft']).optional(),
    surface: z.enum(['mesh', 'splat']).optional(),
  })
  .superRefine((item, context) => {
    if (item.surface !== undefined && item.class !== 'soft' && item.class !== 'foliage')
      context.addIssue({
        code: 'custom',
        path: ['surface'],
        message: 'Only foliage and soft assets can choose a surface.',
        params: { sentence: true, fix: 'Remove the surface field.' },
      })
  })
const scatter = z.strictObject({
  id,
  on,
  radius: number.positive(),
  count: z.int().positive().max(262144),
  kind: z.enum(['canopy', 'bush', 'moss', 'ivy', 'cloud', 'mist', 'vista']),
  target3D: position.optional(),
})
export const sectorsSchema3D = z
  .strictObject({
    format: z.literal(1),
    id,
    kind: z.literal('sectors3D'),
    palette: z.string().min(1).optional(),
    seed: z.int(),
    start: id,
    reach: z.array(id),
    sectors: z.array(sector).min(1),
    openings: z.array(opening),
    anatomy: z
      .array(
        z.strictObject({
          id,
          kit: id,
          on,
          parameters: z.record(z.string(), z.union([number, z.string(), z.boolean()])).optional(),
        }),
      )
      .optional(),
    assets: z.array(placement).optional(),
    splats: z.array(scatter).optional(),
    decals: z
      .array(
        z.strictObject({
          id,
          picture: id,
          turn: number.finite().optional(),
          on,
          at2D: point,
          size2D: z.tuple([number.positive(), number.positive()]),
        }),
      )
      .optional(),
    stations: z
      .array(z.strictObject({ id, position3D: position, lookAt3D: position, lens: number.positive() }))
      .optional(),
  })
  .superRefine((plan, context) => {
    for (const key of ['sectors', 'openings', 'anatomy', 'decals', 'assets', 'splats'] as const) {
      const seen = new Set<string>()
      for (const [index, item] of (plan[key] ?? []).entries()) {
        if (seen.has(item.id))
          context.addIssue({
            code: 'custom',
            path: [key, index, 'id'],
            message: 'This id is repeated.',
            params: { sentence: true, fix: 'Choose a different id.' },
          })
        seen.add(item.id)
      }
    }
  })
export const sectorsKinds3D = { sectors3D: sectorsSchema3D }
export type SectorsPlan3D = z.infer<typeof sectorsSchema3D>
export type Sector3D = z.infer<typeof sector>
export type Opening3D = z.infer<typeof opening>
export function sectors3D(data: SectorsPlan3D) {
  return sectorsSchema3D.parse(data)
}
