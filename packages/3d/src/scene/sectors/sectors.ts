import { z } from 'zod'
import { envelope, field, navigation3D } from '@automataframework/core'
import { foliage } from '../placed/foliage.ts'
import { fracture } from '../placed/fracture.ts'
import { crosses2D, insideLoop, loopsMeet, signedArea2D } from './loops.ts'
const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const number = z.number()
const point = z.tuple([number, number])
const position = z.tuple([number, number, number])
const ownId = field(id, { label: 'Id' })
const place2D = { unit: 'metre', control: 'vector2D' } as const
const place3D = { unit: 'metre', control: 'vector3D' } as const
const slope = { unitless: 'Metres up for each metre along', control: 'vector2D' } as const
const fade = field(z.boolean().optional(), { label: 'Fades for the camera' })
const on = field(z.string().min(1), { label: 'Stands on' })
const surface = z.strictObject({
  material: field(id, { label: 'Material' }),
  condition: field(z.enum(['pristine', 'weathered', 'worn']).optional(), { label: 'Condition' }),
})
const loop = z.array(point).min(3)
/** Validates a navigation connection between world positions. */
export const navigationLink = z.strictObject({
  from3D: field(position, { label: 'Start', ...place3D }),
  to3D: field(position, { label: 'End', ...place3D }),
  type: field(z.enum(['jump', 'climb', 'ladder', 'portal']), { label: 'Move' }),
  cost: field(number.positive(), { label: 'Cost', unitless: 'Travel cost' }),
})
/** Validates a navigation obstacle. */
export const navigationObstacle = z.strictObject({
  radius: field(number.positive(), { label: 'Radius', unit: 'metre' }),
})
const sector = z
  .strictObject({
    id: ownId,
    reverb: field(id.optional(), { label: 'Reverb impulse' }),
    region: field(id, { label: 'Region' }),
    use: field(z.enum(['outside', 'interior', 'roofed']), { label: 'Use' }),
    components: z
      .strictObject({
        foliage3D: foliage.optional(),
        navigation3D: navigation3D.optional(),
        navigationLink3D: navigationLink.optional(),
        navigationObstacle3D: navigationObstacle.optional(),
      })
      .optional(),
    walkable: field(z.boolean(), { label: 'Walkable' }),
    loop2D: field(
      loop.meta({
        examples: [
          [
            [0, 0],
            [4, 0],
            [0, 4],
          ],
        ],
      }),
      { label: 'Outline', unit: 'metre', control: 'polygon2D' },
    ),
    holes2D: field(z.array(loop).optional(), { label: 'Holes', unit: 'metre', control: 'polygon2D' }),
    floor: field(number.meta({ examples: [0] }), { label: 'Floor height', unit: 'metre' }),
    ceiling: field(number.meta({ examples: [3] }), { label: 'Ceiling height', unit: 'metre' }),
    floorSlope2D: field(point.optional(), { label: 'Floor slope', ...slope }),
    ceilingSlope2D: field(point.optional(), { label: 'Ceiling slope', ...slope }),
    surfaces: z.strictObject({
      floor: surface,
      ceiling: surface.optional(),
      walls: surface.extend({ fade }),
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
  id: ownId,
  from: field(id, { label: 'From sector' }),
  to: field(id, { label: 'To sector' }),
  kind: field(z.enum(['open', 'step', 'door', 'window', 'partition']), { label: 'Kind' }),
  a2D: field(point, { label: 'First end', ...place2D }),
  b2D: field(point, { label: 'Second end', ...place2D }),
  sill: field(number.nonnegative().optional(), { label: 'Sill', unit: 'metre' }),
  height: field(number.positive(), { label: 'Height', unit: 'metre' }),
  fade,
})
const placement = z
  .strictObject({
    id: ownId,
    components: z.strictObject({ fracture3D: fracture.optional() }).optional(),
    asset: field(id, { label: 'Asset', reference: 'model3D' }),
    moving: field(z.boolean().optional(), { label: 'Moves' }),
    sector: field(id, { label: 'Sector' }),
    position2D: field(point, { label: 'Position on the floor', ...place2D }),
    position3D: field(position.optional(), { label: 'Position', ...place3D }),
    camera: field(z.enum(['world', 'props']).nullable().optional(), { label: 'Stops the camera as' }),
    turn: field(number.optional(), { label: 'Turn', unit: 'degree', control: 'angle' }),
    class: field(z.enum(['prop-small', 'prop', 'prop-large', 'structure', 'tree', 'foliage', 'soft']).optional(), {
      label: 'Class',
    }),
    surface: field(z.enum(['mesh', 'splat']).optional(), { label: 'Surface' }),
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
  id: ownId,
  on,
  radius: field(number.positive(), { label: 'Radius', unit: 'metre' }),
  count: field(z.int().positive().max(262144), { label: 'Count', unit: 'count' }),
  kind: field(z.enum(['canopy', 'bush', 'moss', 'ivy', 'cloud', 'mist', 'vista']), { label: 'Kind' }),
  target3D: field(position.optional(), { label: 'Centre', ...place3D }),
})
/** Validates a plan of sectors and openings. */
export const sectorsSchema = z
  .strictObject({
    ...envelope('sectors3D', 1, id),
    palette: field(z.string().min(1).optional(), { label: 'Palette' }),
    seed: field(z.int(), { label: 'Seed', unitless: 'Any whole number' }),
    bake: z
      .strictObject({
        tintedShadows: field(z.boolean().optional(), { label: 'Glass tints baked shadows' }),
        cornerOcclusion: field(z.boolean().optional(), { label: 'Bake corner occlusion' }),
        coplanarCull: field(z.boolean().optional(), { label: 'Remove hidden coplanar faces' }),
      })
      .optional(),
    navigationMesh: field(z.boolean().optional(), { label: 'Bake a navigation mesh' }),
    start: field(id, { label: 'First sector' }),
    reach: field(z.array(id), { label: 'Must be reachable' }),
    sectors: z.array(sector).min(1),
    openings: z.array(opening),
    anatomy: z
      .array(
        z.strictObject({
          id: ownId,
          kit: field(id, { label: 'Kit' }),
          on,
          parameters: field(z.record(z.string(), z.union([number, z.string(), z.boolean()])).optional(), {
            label: 'Settings of the kit',
            unitless: 'The kit says what each one means',
          }),
        }),
      )
      .optional(),
    assets: z.array(placement).optional(),
    splats: z.array(scatter).optional(),
    decals: z
      .array(
        z.strictObject({
          id: ownId,
          picture: field(id, { label: 'Picture' }),
          turn: field(number.finite().optional(), { label: 'Turn', unit: 'degree', control: 'angle' }),
          on,
          at2D: field(point, { label: 'Position', ...place2D }),
          size2D: field(z.tuple([number.positive(), number.positive()]), { label: 'Size', ...place2D }),
        }),
      )
      .optional(),
    stations: z
      .array(
        z.strictObject({
          id: ownId,
          position3D: field(position, { label: 'Position', ...place3D }),
          lookAt3D: field(position, { label: 'Looks at', ...place3D }),
          lens: field(number.positive(), { label: 'Lens', unit: 'millimetre' }),
        }),
      )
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
/** Registers content definitions for sectors. */
export const sectorsKinds = { sectors3D: sectorsSchema }
/** Describes a layout of connected sectors. */
export type SectorsPlan = z.infer<typeof sectorsSchema>
/** Defines one region of a sector layout. */
export type Sector = z.infer<typeof sector>
/** Describes a passage in a sector boundary. */
export type Opening = z.infer<typeof opening>
/**
 * Validates a sector layout.
 * @param data - Sector plan to read.
 */
export function sectors(data: SectorsPlan) {
  return sectorsSchema.parse(data)
}
