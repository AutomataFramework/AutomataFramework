import { mapSchema } from '@automataframework/extensions/maps'
import {
  type ContentKind,
  type Reference,
  changeEach,
  changeFields,
  contentValue,
  describeZodIssue,
  envelope,
  field,
  kind,
  nameConditions,
  positiveNumber,
  recordId,
  slugId,
  uniqueIds,
  withIds,
} from '@automataframework/core'
import { z } from 'zod'
import { crafted, form, nameParts, optionalPosition, position, rotation, size, vector } from './craft.ts'

const id = z
  .string()
  .regex(
    new RegExp(slugId.toJSONSchema().pattern!),
    'Start with a lowercase letter and use lowercase letters, digits or hyphens',
  )
const text = z.string().min(1)
const ownId = field(id, { label: 'Id' })
const surface = z.enum(['mesh', 'splat'])
const placement = { position3D: position, rotation3D: rotation }
const positive = positiveNumber()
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
  to: z.union([
    field(id, { label: 'To sector' }),
    z.strictObject({
      environment: field(id, { label: 'Environment', reference: 'environment3D' }),
      sector: field(id, { label: 'Arrival sector' }),
      portal: field(id, { label: 'Arrival portal' }),
    }),
  ]),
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
/** Describes a playable environment and its connections. */
export type Environment = z.input<typeof file>
/** Validates environment resources. */
export const environmentSchema: z.ZodType<Environment> = file.superRefine(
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
        if (typeof entry[end] === 'string' && !names.has(entry[end]))
          issue(['portals', index, end], `names missing sector "${entry[end]}"`, 'Choose an id from sectors.')
    }
  },
)

const schemaMessage = (issue: z.core.$ZodIssue) => issue.message
const pieceWords = (issue: z.core.$ZodIssue) =>
  describeZodIssue(issue, {
    unrecognized_keys: () => (issue.code === 'unrecognized_keys' ? 'Remove unknown field ' + issue.keys[0] : undefined),
    invalid_type: schemaMessage,
    invalid_union: schemaMessage,
    invalid_value: schemaMessage,
    too_small: schemaMessage,
    too_big: schemaMessage,
  })

const namePiece = changeFields({ parts: nameParts, collider: withIds('collider') })
const nameTravel = changeFields({ travel: changeFields({ when: nameConditions }) })
export const environmentKind3D: ContentKind<Environment> = kind({
  name: 'environment3D',
  format: 2,
  path: 'content/{id}.json',
  schema: environmentSchema,
  upgrades: { 1: changeFields({ pieces: changeEach(namePiece), sectors: changeEach(nameTravel) }) },
  moreReferences({ id: environmentId, portals }) {
    const links: Reference[] = []
    const local = { kind: 'environment3D', id: environmentId, list: 'sectors' }
    for (const [index, { from, to }] of portals.entries()) {
      links.push({ kind: 'sector', id: from, path: ['portals', index, 'from'], within: local })
      if (typeof to === 'string') {
        links.push({ kind: 'sector', id: to, path: ['portals', index, 'to'], within: local })
        continue
      }
      for (const member of ['sector', 'portal'] as const)
        links.push({
          kind: member,
          id: to[member],
          path: ['portals', index, 'to', member],
          within: { kind: 'environment3D', id: to.environment, list: member + 's' },
        })
    }
    return links
  },
  check(source, project) {
    const sourceFile = project.find('environment3D', source.id)
    if (!sourceFile) return []
    return source.portals.flatMap(({ to }, index) => {
      if (typeof to === 'string') return []
      const key = project.find('environment3D', to.environment)
      const target = key ? (project.file(key) as Environment | undefined) : undefined
      if (
        !Array.isArray(target?.portals) ||
        !Array.isArray(target.sectors) ||
        !target.sectors.some((item) => item?.id === to.sector)
      )
        return []
      const arrival = target.portals.find((item) => item?.id === to.portal)
      if (!arrival || arrival.from === to.sector || arrival.to === to.sector) return []
      return [
        {
          file: sourceFile,
          path: ['portals', index, 'to', 'portal'],
          message: 'Portal "' + to.portal + '" does not touch sector "' + to.sector + '".',
          fix: 'Choose a portal in the arrival sector.',
        },
      ]
    })
  },
  explain(issue, data) {
    const { path } = issue
    if (path[0] !== 'pieces' || path.length < 2 || issue.code === 'invalid_key') return undefined
    if (issue.code !== 'invalid_union' || path.length > 2) return { message: pieceWords(issue) }
    // A piece that lists parts is a crafted one, so only the mistakes against that form help.
    const written = (data as Environment).pieces[String(path[1])]
    const branch = written instanceof Object && 'parts' in written ? 0 : 1
    return issue.errors[branch]!.map((found) => ({ path: [...path, ...found.path], message: pieceWords(found) }))
  },
})
/**
 * Reads and validates environment content.
 * @param data - Environment data to check.
 */
export function environment(data: Environment): Environment {
  return contentValue(environmentKind3D, data)
}
