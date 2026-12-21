import { z } from 'zod'

export const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'Use a lowercase name starting with a letter.')
export const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'Write the colour as #rrggbb.')
const landmark = z.enum(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01'])
const station = z.strictObject({
  at: z.union([landmark, z.number().min(0).max(1)]),
  ease: z.number().nonnegative(),
})
const count = z.int().min(2).max(32)
const panel = z
  .strictObject({
    id,
    on: z.enum([
      'torso',
      'head',
      'arm-left',
      'arm-right',
      'hand-left',
      'hand-right',
      'leg-left',
      'leg-right',
      'foot-left',
      'foot-right',
    ]),
    around: z.tuple([z.number(), z.number()]),
    nu: count,
    nv: count,
    along: z.array(station).min(2),
  })
  .superRefine(({ on, along, around }, context) => {
    if (around[0] === around[1])
      context.addIssue({ code: 'custom', path: ['around'], message: 'Choose two different turns.' })
    let previous = -1
    for (const [i, { at }] of along.entries()) {
      const order = typeof at === 'number' ? at : landmark.options.indexOf(at)
      if ((on === 'torso') !== (typeof at === 'string') || order <= previous)
        context.addIssue({
          code: 'custom',
          path: ['along', i, 'at'],
          message:
            on === 'torso'
              ? 'Use spine landmarks in order from pelvis to neck_01.'
              : 'Use increasing shares from 0 to 1.',
        })
      previous = order
    }
  })
const seam = z.strictObject({ id, join: z.tuple([z.string(), z.string()]), trim: z.boolean().optional() })
function distinct(items: { id: string }[], context: z.RefinementCtx, path: string[] = []) {
  const names = new Set<string>()
  for (const [index, item] of items.entries()) {
    if (names.has(item.id))
      context.addIssue({ code: 'custom', path: [...path, index, 'id'], message: 'Choose a different name.' })
    names.add(item.id)
  }
}
const garment = z
  .strictObject({
    id,
    slot: id,
    worn: z.boolean(),
    thickness: z.number().positive(),
    pattern: z.enum(['solid', 'stripe', 'sash']),
    fabric: z.strictObject({ shell: colour, lining: colour, trim: colour }),
    panels: z.array(panel).min(1).max(16),
    seams: z.array(seam).optional(),
  })
  .superRefine(({ panels, seams = [] }, context) => {
    distinct(panels, context, ['panels'])
    distinct(seams, context, ['seams'])
    const used = new Set<string>()
    for (const [index, { join }] of seams.entries()) {
      let length: number | undefined
      for (const [side, key] of join.entries()) {
        const problem = (message: string) =>
          context.addIssue({ code: 'custom', path: ['seams', index, 'join', side], message })
        const match = /^([a-z][a-z0-9-]*)\.([uv])[01]$/.exec(key)
        const source = panels.find((item) => item.id === match?.[1])
        if (!source) {
          problem('Name a panel edge ending in .u0, .u1, .v0 or .v1.')
          continue
        }
        const vertices = match![2] === 'u' ? source.nv : source.nu
        if (used.has(key)) problem('Use each panel edge only once.')
        if (length !== undefined && length !== vertices) problem('Join edges with equal vertex counts.')
        length = vertices
        used.add(key)
      }
    }
  })
export const outfit = z
  .array(garment)
  .min(1)
  .max(30)
  .superRefine((items, context) => {
    distinct(items, context)
    const worn = new Set<string>()
    for (const [index, item] of items.entries())
      if (item.worn) {
        if (worn.has(item.slot))
          context.addIssue({ code: 'custom', path: [index, 'worn'], message: 'Wear only one garment in this slot.' })
        worn.add(item.slot)
      }
  })
export type Garment3D = z.infer<typeof garment>
export type Panel3D = z.infer<typeof panel>
