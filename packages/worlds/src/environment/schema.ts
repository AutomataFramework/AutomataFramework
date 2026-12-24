import { mapSchema } from '@automataframework/extensions/maps'
import {
  type ContentKind,
  changeEach,
  changeFields,
  contentValue,
  envelope,
  field,
  kind,
  nameConditions,
  recordId,
  uniqueIds,
  withIds,
} from '@automataframework/core'
import { z } from 'zod'
import { crafted, form, nameParts, optionalPosition, position, rotation, size, vector } from './craft.ts'

const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/, 'Start with a lowercase letter and use lowercase letters, digits or hyphens')
const text = z.string().min(1)
const ownId = field(id, { label: 'Id' })
const surface = z.enum(['mesh', 'splat'])
const placement = { position3D: position, rotation3D: rotation }
const positive = z.number().positive()
const properties = {
  id: recordId,
  position3D: optionalPosition,
  rotation3D: rotation,
  ground: field(text.optional(), { label: 'Ground' }),
  layer: field(text.optional(), { label: 'Layer' }),
  mask: field(z.array(text).optional(), { label: 'Meets layers' }),
  sensor: field(z.boolean().optional(), { label: 'Only senses' }),
  friction: field(z.number().nonnegative().optional(), { label: 'Friction', unitless: 'A coefficient' }),
  bounce: field(z.number().nonnegative().optional(), { label: 'Bounce', unit: 'share' }),
  density: field(positive.optional(), { label: 'Density', unitless: 'Kilograms in a cubic metre' }),
}
const radius = field(positive, { label: 'Radius', unit: 'metre' })
const height = field(positive, { label: 'Height', unit: 'metre' })
const model = field(id, { label: 'Model', reference: 'model3D' })
const collider = z.discriminatedUnion('shape', [
  z.strictObject({ ...properties, shape: form('box'), size3D: size }),
  z.strictObject({ ...properties, shape: form('sphere'), radius }),
  z.strictObject({ ...properties, shape: form('cylinder'), height, radius }),
  z
    .strictObject({ ...properties, shape: form('capsule'), height, radius })
    .refine((value) => value.height >= 2 * value.radius, 'Make the capsule at least as tall as its diameter'),
  z.strictObject({
    ...properties,
    shape: form('hull'),
    points3D: field(z.array(vector).min(4).max(64), { label: 'Points', unit: 'metre', control: 'vector3D' }),
  }),
  z.strictObject({ ...properties, shape: form('mesh'), model }),
])
const asset = z.strictObject({
  model,
  surface: field(surface.default('mesh'), { label: 'Surface' }),
  collider: z.array(collider).superRefine(uniqueIds).optional(),
})
const piece = z.union([crafted, asset])
const box = { id: ownId, position3D: position, size3D: size }
const sector = z.strictObject({
  ...box,
  floor: field(text, { label: 'Ground of the floor' }),
  travel: mapSchema.shape.places.element.shape.travel,
  name: field(text.optional(), { label: 'Name on the map', control: 'words' }),
  legend: field(text.optional(), { label: 'Legend entry' }),
  pieces: z
    .array(
      z.strictObject({
        id: ownId,
        piece: field(id, { label: 'Piece' }),
        ...placement,
        surface: field(surface.optional(), { label: 'Surface' }),
      }),
    )
    .optional(),
})
const portal = z.strictObject({
  ...box,
  from: field(id, { label: 'From sector' }),
  to: field(id, { label: 'To sector' }),
  oneWay: field(z.boolean().optional(), { label: 'One way' }),
  cost: field(z.int().positive().optional(), { label: 'Cost', unitless: 'Costs are compared with each other' }),
  door: z.strictObject({ closed: field(z.boolean(), { label: 'Closed' }) }).optional(),
})
const mapSettings = z.strictObject({
  origin3D: field(vector, { label: 'Corner of the map', unit: 'metre', control: 'vector3D' }),
  scale: field(positive, { label: 'Scale', unitless: 'Map pixels for each metre' }),
  legend: z.array(
    z.strictObject({
      id: field(text, { label: 'Id' }),
      label: field(text, { label: 'Name', control: 'words' }),
      icon: field(text, { label: 'Picture', reference: 'image' }),
    }),
  ),
})
const file = z.strictObject({
  ...envelope('environment3D', 2, id),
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

const namePiece = changeFields({ parts: nameParts, collider: withIds('collider') })
const nameTravel = changeFields({ travel: changeFields({ when: nameConditions }) })
export const environmentKind3D: ContentKind<Environment3D> = kind({
  name: 'environment3D',
  format: 2,
  path: 'content/{id}.json',
  schema: environmentSchema3D,
  upgrades: { 1: changeFields({ pieces: changeEach(namePiece), sectors: changeEach(nameTravel) }) },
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
