import { z } from 'zod'

export const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'Use a lowercase name starting with a letter.')
export const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'Write the colour as #rrggbb.')
const landmark = z.enum(['crotch', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01'])
const station = z.strictObject({
  at: z.union([landmark, z.number().min(0).max(1)]),
  ease: z.number().nonnegative(),
  drop: z.number().min(-0.3).max(0.3).optional(),
  turn: z.tuple([z.number(), z.number()]).optional(),
})
const count = z.int().min(2).max(64)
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
      'sling-left',
      'sling-right',
    ]),
    around: z.tuple([z.number(), z.number()]),
    nu: count,
    nv: count,
    along: z.array(station).min(2),
    width: z.number().positive().max(0.3).optional(),
  })
  .superRefine(({ on, along, around }, context) => {
    if (around[0] === around[1])
      context.addIssue({ code: 'custom', path: ['around'], message: 'Choose two different turns.' })
    let previous = -1
    const trunk = on === 'torso' || on.startsWith('sling')
    for (const [i, { at, drop = 0 }] of along.entries()) {
      // Two stations can share a landmark when the second drops less.
      const order = typeof at === 'number' ? at : landmark.options.indexOf(at) - drop
      if (trunk !== (typeof at === 'string') || order <= previous)
        context.addIssue({
          code: 'custom',
          path: ['along', i, 'at'],
          message: trunk
            ? 'Use spine landmarks in order from pelvis to neck_01.'
            : 'Use increasing shares from 0 to 1.',
        })
      previous = order
    }
  })
const place = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)])
const size = z.number().positive().max(0.6)
const spot = { panel: id, at: place, lift: z.number().nonnegative().max(0.05).optional() }
const area = { ...spot, size: z.tuple([size, size]), tilt: z.number().min(-1).max(1).optional() }
const trim = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('seam'), panel: id, from: place, to: place }),
  z.strictObject({ kind: z.literal('button'), ...spot, size }),
  z.strictObject({ kind: z.literal('buckle'), ...area }),
  z.strictObject({ kind: z.literal('pocket'), ...area, style: z.enum(['welt', 'patch', 'flap', 'cargo']) }),
  z.strictObject({
    kind: z.literal('placket'),
    panel: id,
    edge: z.enum(['u0', 'u1']),
    width: size,
    from: z.number().min(0).max(1),
    to: z.number().min(0).max(1),
    buttons: z.int().min(0).max(12),
  }),
  z.strictObject({
    kind: z.literal('cuff'),
    panels: z.array(id).min(1).max(4),
    height: size,
    lift: size,
    tab: z.number().min(0).max(1).optional(),
    edge: z.enum(['v0', 'v1']).optional(),
  }),
  z.strictObject({
    kind: z.literal('collar'),
    panels: z.tuple([id, id, id]),
    stand: size,
    fall: size,
    point: z.number().nonnegative().max(0.2),
    spread: z.number().min(0).max(1),
  }),
  z.strictObject({ kind: z.literal('sole'), panel: id, height: size }),
  z.strictObject({ kind: z.literal('toe-cap'), panel: id, length: size }),
  z.strictObject({ kind: z.literal('laces'), panel: id, rows: z.int().min(2).max(8) }),
])
export type Trim3D = z.infer<typeof trim>
const seam = z.strictObject({
  id,
  join: z.tuple([z.string(), z.string()]),
  trim: z.boolean().optional(),
  stitched: z.boolean().optional(),
})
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
    cut: z.enum(['close', 'tailored']).optional(),
    weave: z.enum(['plain', 'canvas', 'twill', 'knit', 'leather']).optional(),
    trims: z.array(trim).max(48).optional(),
    hang: z.number().positive().max(2).optional(),
    pattern: z.enum(['solid', 'stripe', 'sash']),
    fabric: z.strictObject({ shell: colour, lining: colour, trim: colour }),
    panels: z.array(panel).min(1).max(16),
    seams: z.array(seam).optional(),
  })
  .superRefine(({ panels, seams = [], trims = [], cut }, context) => {
    distinct(panels, context, ['panels'])
    for (const [index, { on, along }] of panels.entries()) {
      const shaped = on.startsWith('sling') || along.some(({ at, drop, turn }) => at === 'crotch' || drop || turn)
      if (cut === 'tailored' ? /^(head|hand)/.test(on) : shaped)
        context.addIssue({
          code: 'custom',
          path: ['panels', index, 'on'],
          message:
            cut === 'tailored'
              ? 'Tailor the torso, arms, legs, feet or a sling.'
              : 'Set cut to tailored for a sling, a crotch station, drop or turn.',
        })
    }
    for (const [index, detail] of trims.entries()) {
      const field = 'panels' in detail ? 'panels' : 'panel'
      const problem = (message: string) => context.addIssue({ code: 'custom', path: ['trims', index, field], message })
      const named = ('panels' in detail ? detail.panels : [detail.panel]).map((name) =>
        panels.find((item) => item.id === name),
      )
      const boot = ['sole', 'toe-cap', 'laces'].includes(detail.kind)
      if (cut !== 'tailored') problem('Set cut to tailored to add trims.')
      else if (named.some((item) => !item)) problem('Name a panel of this garment.')
      else if (boot && !named.every((item) => item!.on.startsWith('foot'))) problem('Put boot trims on a foot panel.')
    }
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
