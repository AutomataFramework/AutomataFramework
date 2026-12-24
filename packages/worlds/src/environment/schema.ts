import { mapSchema } from '@automataframework/extensions/maps'
import { type ContentKind, contentValue, kind } from '@automataframework/core'
import { z } from 'zod'
import { crafted, rotation, size, vector } from './craft.ts'

const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/, 'Start with a lowercase letter and use lowercase letters, digits or hyphens')
const text = z.string().min(1)
const surface = z.enum(['mesh', 'splat'])
const placement = { position3D: vector, rotation3D: rotation.optional() }
const positive = z.number().positive()
const properties = {
  position3D: vector.optional(),
  rotation3D: rotation.optional(),
  ground: text.optional(),
  layer: text.optional(),
  mask: z.array(text).optional(),
  sensor: z.boolean().optional(),
  friction: z.number().nonnegative().optional(),
  bounce: z.number().nonnegative().optional(),
  density: positive.optional(),
}
const collider = z.discriminatedUnion('shape', [
  z.strictObject({ ...properties, shape: z.literal('box'), size3D: size }),
  z.strictObject({ ...properties, shape: z.literal('sphere'), radius: positive }),
  z.strictObject({ ...properties, shape: z.literal('cylinder'), height: positive, radius: positive }),
  z
    .strictObject({ ...properties, shape: z.literal('capsule'), height: positive, radius: positive })
    .refine((value) => value.height >= 2 * value.radius, 'Make the capsule at least as tall as its diameter'),
  z.strictObject({ ...properties, shape: z.literal('hull'), points3D: z.array(vector).min(4).max(64) }),
  z.strictObject({ ...properties, shape: z.literal('mesh'), model: id }),
])
const asset = z.strictObject({ model: id, surface: surface.default('mesh'), collider: z.array(collider).optional() })
const piece = z.union([crafted, asset])
const box = { id, position3D: vector, size3D: size }
const sector = z.strictObject({
  ...box,
  floor: text,
  travel: mapSchema.shape.places.element.shape.travel,
  name: text.optional(),
  legend: text.optional(),
  pieces: z.array(z.strictObject({ id, piece: id, ...placement, surface: surface.optional() })).optional(),
})
const portal = z.strictObject({
  ...box,
  from: id,
  to: id,
  oneWay: z.boolean().optional(),
  cost: z.int().positive().optional(),
  door: z.strictObject({ closed: z.boolean() }).optional(),
})
const mapSettings = z.strictObject({
  origin3D: vector,
  scale: positive,
  legend: z.array(z.strictObject({ id: text, label: text, icon: text })),
})
const file = z.strictObject({
  format: z.literal(1),
  kind: z.literal('environment3D'),
  id,
  map: mapSettings.optional(),
  pieces: z.record(id, piece),
  sectors: z.array(sector).min(1),
  portals: z.array(portal),
})
export type Environment3D = z.input<typeof file>
export const environmentSchema3D: z.ZodType<Environment3D> = file.superRefine(
  ({ sectors, portals, pieces, map }, context) => {
    const issue = (path: (string | number)[], message: string, fix: string) =>
      context.addIssue({ code: 'custom', path, message, params: { fix } })
    const count = sectors.length + portals.length
    if (count > 4096) issue(['sectors'], `has ${count} places`, 'Use at most 4096 sectors and portals together.')
    const ids = new Set<string>()
    function unique(name: string, path: (string | number)[]) {
      if (ids.has(name)) issue(path, `repeats "${name}"`, 'Give each object a unique id.')
      ids.add(name)
    }
    const names = new Set(sectors.map((entry) => entry.id))
    for (const [index, entry] of sectors.entries()) {
      unique(entry.id, ['sectors', index, 'id'])
      unique(entry.id + '-floor', ['sectors', index, 'id'])
      if (map && entry.name && !map.legend.some((item) => item.id === entry.legend))
        issue(['sectors', index, 'legend'], 'needs a legend entry', 'Choose an id from map.legend.')
      for (const [slot, item] of (entry.pieces ?? []).entries()) {
        const path = ['sectors', index, 'pieces', slot]
        unique(item.id, [...path, 'id'])
        if (!Object.hasOwn(pieces, item.piece))
          issue([...path, 'piece'], `names missing piece "${item.piece}"`, 'Choose an id from pieces.')
        else if (item.surface === 'splat' && 'parts' in pieces[item.piece]!)
          issue([...path, 'surface'], 'requests splats for a crafted piece', 'Use mesh.')
      }
    }
    for (const [index, entry] of portals.entries()) {
      unique(entry.id, ['portals', index, 'id'])
      for (const end of ['from', 'to'] as const)
        if (!names.has(entry[end]))
          issue(['portals', index, end], `names missing sector "${entry[end]}"`, 'Choose an id from sectors.')
    }
  },
)

const pieceWords = (issue: z.core.$ZodIssue) =>
  issue.code === 'unrecognized_keys' ? 'Remove unknown field ' + issue.keys[0] : issue.message

export const environmentKind3D: ContentKind<Environment3D> = kind({
  name: 'environment3D',
  format: 1,
  path: 'content/{id}.json',
  schema: environmentSchema3D,
  explain(issue, data) {
    const { path } = issue
    if (path[0] !== 'pieces' || path.length < 2 || issue.code === 'invalid_key') return undefined
    if (issue.code !== 'invalid_union' || path.length > 2) return { message: pieceWords(issue) }
    // A piece that lists parts is a crafted one, so only the mistakes against that form help.
    const written = (data as Environment3D).pieces[String(path[1])]
    const branch = written instanceof Object && 'parts' in written ? 0 : 1
    return issue.errors[branch]!.map((found) => ({ path: [...path, ...found.path], message: pieceWords(found) }))
  },
})
export function environment3D(data: Environment3D): Environment3D {
  return contentValue(environmentKind3D, data)
}
