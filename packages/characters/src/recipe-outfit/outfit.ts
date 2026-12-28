import { z } from 'zod'
import { type FieldUnit, field, recordId, uniqueIds } from '@automataframework/core'

export const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'Use a lowercase name starting with a letter.')
export const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'Write the colour as #rrggbb.')
const landmark = z.enum(['crotch', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01'])
const setting = <Schema extends z.ZodType>(schema: Schema, label: string, unit: FieldUnit) =>
  field(schema, { label, unit })
const share = z.number().min(0).max(1)
const turns = 'Whole turns around the body'
const station = z.strictObject({
  id: recordId,
  at: setting(z.union([landmark, share]), 'At', 'share'),
  ease: setting(z.number().nonnegative(), 'Room to the body', 'metre'),
  drop: setting(z.number().min(-0.3).max(0.3).optional(), 'Drop', 'metre'),
  turn: field(z.tuple([z.number(), z.number()]).optional(), { label: 'Turned edges', unitless: turns }),
})
const ownId = field(id, { label: 'Id' })
const count = z.int().min(2).max(64)
const panel = z
  .strictObject({
    id: ownId,
    on: field(
      z.enum([
        'torso',
        'skirt',
        'hat',
        'band',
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
      { label: 'On' },
    ),
    around: field(z.tuple([z.number(), z.number()]).meta({ examples: [[0, 1]] }), { label: 'Around', unitless: turns }),
    nu: setting(count, 'Points around', 'count'),
    nv: setting(count, 'Points along', 'count'),
    along: z
      .array(station)
      .min(2)
      .superRefine(uniqueIds)
      .meta({
        examples: [
          [
            { id: 'waist', at: 'pelvis', ease: 0.02 },
            { id: 'collar', at: 'neck_01', ease: 0.02 },
          ],
        ],
      }),
    width: setting(z.number().positive().max(0.3).optional(), 'Width', 'metre'),
  })
  .superRefine(({ on, along, around }, context) => {
    if (around[0] === around[1])
      context.addIssue({ code: 'custom', path: ['around'], message: 'Choose two different turns.' })
    let previous = -1
    const trunk = on === 'torso' || on === 'band' || on.startsWith('sling')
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
const place = (label: string) => field(z.tuple([share, share]), { label, unit: 'share', control: 'vector2D' })
const size = z.number().positive().max(0.6)
const metres = (label: string) => setting(size, label, 'metre')
const onPanel = { panel: field(id, { label: 'Panel' }) }
const spot = {
  ...onPanel,
  at: place('At'),
  lift: setting(z.number().nonnegative().max(0.05).optional(), 'Lift', 'metre'),
}
const area = {
  ...spot,
  size: field(z.tuple([size, size]), { label: 'Size', unit: 'metre', control: 'vector2D' }),
  tilt: field(z.number().min(-1).max(1).optional(), { label: 'Tilt', unitless: 'The slope of its sides' }),
}
const part = <Kind extends string>(kind: Kind) => ({
  id: recordId,
  kind: field(z.literal(kind), { label: 'Kind' }),
})
const trim = z.discriminatedUnion('kind', [
  z.strictObject({ ...part('seam'), ...onPanel, from: place('From'), to: place('To') }),
  z.strictObject({ ...part('button'), ...spot, size: metres('Size') }),
  z.strictObject({ ...part('buckle'), ...area }),
  z.strictObject({
    ...part('pocket'),
    ...area,
    style: field(z.enum(['welt', 'patch', 'flap', 'cargo']), { label: 'Style' }),
  }),
  z.strictObject({
    ...part('placket'),
    ...onPanel,
    edge: field(z.enum(['u0', 'u1']), { label: 'Edge' }),
    width: metres('Width'),
    from: setting(share, 'From', 'share'),
    to: setting(share, 'To', 'share'),
    buttons: setting(z.int().min(0).max(12), 'Buttons', 'count'),
  }),
  z.strictObject({
    ...part('cuff'),
    panels: field(z.array(id).min(1).max(4), { label: 'Panels' }),
    height: metres('Height'),
    lift: metres('Lift'),
    tab: setting(share.optional(), 'Tab', 'share'),
    edge: field(z.enum(['v0', 'v1']).optional(), { label: 'Edge' }),
  }),
  z.strictObject({
    ...part('collar'),
    panels: field(z.tuple([id, id, id]), { label: 'Panels' }),
    stand: metres('Stand'),
    fall: metres('Fall'),
    point: setting(z.number().nonnegative().max(0.2), 'Point', 'metre'),
    spread: setting(share, 'Spread', 'share'),
  }),
  z.strictObject({ ...part('sole'), ...onPanel, height: metres('Height') }),
  z.strictObject({ ...part('toe-cap'), ...onPanel, length: metres('Length') }),
  z.strictObject({ ...part('laces'), ...onPanel, rows: setting(z.int().min(2).max(8), 'Rows', 'count') }),
])
export type Trim3D = z.input<typeof trim>
const seam = z.strictObject({
  id: ownId,
  join: field(z.tuple([z.string(), z.string()]), { label: 'Joins edges' }),
  trim: field(z.boolean().optional(), { label: 'Trimmed' }),
  stitched: field(z.boolean().optional(), { label: 'Stitched' }),
})
function distinct(items: { id: string }[], context: z.RefinementCtx, path: string[] = []) {
  const names = new Set<string>()
  for (const [index, item] of items.entries()) {
    if (names.has(item.id))
      context.addIssue({ code: 'custom', path: [...path, index, 'id'], message: 'Choose a different name.' })
    names.add(item.id)
  }
}
const layer = z.int().nonnegative()
const order = { label: 'Layer', unitless: 'Zero is next to the skin. Higher layers cover lower ones.' }
const garment = z
  .strictObject({
    id: ownId,
    layer: field(layer.optional(), order),
    slot: field(id, { label: 'Slot' }),
    wears: field(z.boolean().optional(), { label: 'Keep the layer beneath for tears' }),
    worn: field(z.boolean(), { label: 'Worn' }),
    thickness: setting(z.number().positive(), 'Thickness', 'metre'),
    cut: field(z.enum(['close', 'tailored']).optional(), { label: 'Cut' }),
    weave: field(z.enum(['plain', 'canvas', 'twill', 'knit', 'leather']).optional(), { label: 'Weave' }),
    trims: z.array(trim).max(48).superRefine(uniqueIds).optional(),
    hang: field(z.number().positive().max(2).optional(), { label: 'Hang', unitless: 'Times the usual hang' }),
    pattern: field(z.enum(['solid', 'stripe', 'sash']), { label: 'Pattern' }),
    fabric: z.strictObject({
      shell: field(colour, { label: 'Outside', control: 'colour' }),
      lining: field(colour, { label: 'Lining', control: 'colour' }),
      trim: field(colour, { label: 'Trim', control: 'colour' }),
    }),
    panels: z.array(panel).min(1).max(16),
    seams: z.array(seam).optional(),
  })
  .superRefine(({ panels, seams = [], trims = [], cut }, context) => {
    distinct(panels, context, ['panels'])
    for (const [index, { on, along }] of panels.entries()) {
      const shaped =
        ['skirt', 'hat', 'band'].includes(on) ||
        on.startsWith('sling') ||
        along.some(({ at, drop, turn }) => at === 'crotch' || drop || turn)
      if (cut === 'tailored' ? /^(head|hand)/.test(on) : shaped)
        context.addIssue({
          code: 'custom',
          path: ['panels', index, 'on'],
          message:
            cut === 'tailored'
              ? 'Tailor the torso, arms, legs, feet, skirts, hats, bands or a sling.'
              : 'Set cut to tailored for a skirt, hat, band, sling, crotch station, drop or turn.',
        })
    }
    for (const [index, detail] of trims.entries()) {
      const named = 'panels' in detail ? 'panels' : 'panel'
      const problem = (message: string) => context.addIssue({ code: 'custom', path: ['trims', index, named], message })
      const found = ('panels' in detail ? detail.panels : [detail.panel]).map((name) =>
        panels.find((item) => item.id === name),
      )
      const boot = ['sole', 'toe-cap', 'laces'].includes(detail.kind)
      if (cut !== 'tailored') problem('Set cut to tailored to add trims.')
      else if (found.some((item) => !item)) problem('Name a panel of this garment.')
      else if (boot && !found.every((item) => item!.on.startsWith('foot'))) problem('Put boot trims on a foot panel.')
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
function checkOutfit(items: z.output<typeof garment>[], context: z.RefinementCtx) {
  distinct(items, context)
  const worn = new Set<string>()
  for (const [index, item] of items.entries())
    if (item.worn) {
      if (worn.has(item.slot))
        context.addIssue({ code: 'custom', path: [index, 'worn'], message: 'Wear only one garment in this slot.' })
      worn.add(item.slot)
    }
}
export const outfit = z.array(garment).max(30).superRefine(checkOutfit)
export const layeredOutfit = z
  .array(garment.safeExtend({ layer: field(layer, order) }))
  .max(30)
  .superRefine(checkOutfit)
// Clothes as code may write them, with or without the ids of trims and stations.
export type Garment3D = z.input<typeof garment>
export type Panel3D = z.input<typeof panel>
