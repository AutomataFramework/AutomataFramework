import { sourceKey } from '../map-geometry/resolve.ts'
import { glyphName } from './glyphs.ts'
import { z } from 'zod'
import type { PlacesFile } from '../levels/schema.ts'
import type { PathsFile } from '../paths/schema.ts'
import { conditionList, envelope, field, kind, uniqueIds } from '@automataframework/core'
import { changeEach, changeFields, nameConditions, upgrade } from '@automataframework/core'

const id = z.string().min(1)
const ownId = field(id, { label: 'Id' })
const length = z.number().positive()
const point = z.strictObject({ x: z.number(), y: z.number() })
const place = z.strictObject({
  id: ownId,
  name: field(id, { label: 'Name', control: 'words' }),
  position2D: field(point, { label: 'Position', unit: 'pixel', control: 'vector2D' }),
  legend: field(id, { label: 'Legend entry' }),
  reach: field(z.number().optional(), { label: 'Reach', unit: 'pixel' }),
  found: field(z.boolean().optional(), { label: 'Found from the start' }),
  travel: z
    .strictObject({
      to: field(id, { label: 'Travel to', reference: 'places' }),
      arrive: field(id, { label: 'Arrive at door' }),
      when: field(conditionList.optional(), { label: 'When', control: 'conditions' }),
    })
    .optional(),
})
const units = { unitless: 'In the map’s world units' }
const bounds2D = z.strictObject({
  x: field(z.number(), { label: 'Left', ...units }),
  y: field(z.number(), { label: 'Top', ...units }),
  width: field(length, { label: 'Width', ...units }),
  height: field(length, { label: 'Height', ...units }),
})
const band = {
  id: ownId,
  from: field(z.number(), { label: 'Lower height', ...units }),
  to: field(z.number(), { label: 'Upper height', ...units }),
}
const segment = z.strictObject({
  a2D: field(point, { label: 'Start', control: 'vector2D', ...units }),
  b2D: field(point, { label: 'End', control: 'vector2D', ...units }),
})
const door = segment.extend({
  kind: field(z.enum(['open', 'step', 'door', 'window', 'partition']), { label: 'Opening' }),
})
const area = z.strictObject({
  id: ownId,
  kind: field(z.enum(['floor', 'solid']), { label: 'Surface' }),
  room: field(id.optional(), { label: 'Room' }),
  loops2D: field(z.array(z.array(point).min(3)).min(1), { label: 'Outline and holes', control: 'polygon2D', ...units }),
})
const floor = z.strictObject({
  ...band,
  areas: z.array(area).superRefine(uniqueIds),
  walls2D: field(z.array(segment), { label: 'Walls', control: 'path2D' }),
  doors2D: field(z.array(door), { label: 'Doors', control: 'path2D' }),
  lines2D: field(z.array(segment), { label: 'Lines', control: 'path2D' }),
})

const groundFloor = { id: 'ground', from: 0, to: 3, areas: [], walls2D: [], doors2D: [], lines2D: [] }
const hall = { unit: 'metre', bounds2D: { x: 0, y: 0, width: 10, height: 10 }, floors: [groundFloor] }
/** Validates a baked map in world coordinates. */
export const mapGeometrySchema = z
  .strictObject({
    ...envelope('mapGeometry', 1, id),
    unit: field(z.enum(['pixel', 'metre']), { label: 'World unit' }),
    bounds2D,
    floors: z.array(floor).min(1).superRefine(uniqueIds),
  })
  .superRefine(({ floors }, check) => {
    for (const problem of bandProblems(floors)) check.addIssue({ code: 'custom', ...problem })
  })
  .meta({ examples: [{ kind: 'mapGeometry', format: 1, id: 'hall', ...hall }] })
const contentPath = 'content/{id}.json'
/** Registers baked map geometry as content. */
export const mapGeometryKind = kind({ name: 'mapGeometry', format: 1, path: contentPath, schema: mapGeometrySchema })
/** Geometry stored in a mapGeometry content file. */
export type MapGeometryFile = z.infer<typeof mapGeometrySchema>

const type = <Name extends string>(name: Name) => field(z.literal(name), { label: 'Source' })
const mapSource = z.discriminatedUnion('type', [
  z.strictObject({
    type: type('tilemap2D'),
    tilemap: field(id, { label: 'Tilemap', reference: 'tilemap2D' }),
    layers: field(z.array(id).optional(), { label: 'Layers' }),
  }),
  z.strictObject({ type: type('scene2D'), scene: field(id, { label: 'Scene', reference: 'scene2D' }) }),
  z.strictObject({ type: type('paths'), paths: field(id, { label: 'Paths', reference: 'paths' }) }),
  z.strictObject({ type: type('sectors3D'), sectors: field(id, { label: 'Sectors', reference: 'sectors3D' }) }),
  z.strictObject({ type: type('geometry'), geometry: field(id, { label: 'Geometry', reference: 'mapGeometry' }) }),
])
const picture = field(id.optional(), { label: 'Picture', reference: 'image' })
const label = field(id.optional(), { label: 'Name', control: 'words' })
const fogSettings = z.strictObject({
  mode: field(z.enum(['off', 'radius', 'room']), { label: 'Reveal' }),
  radius: field(length.optional(), { label: 'Radius', ...units }),
})
const markers = z.strictObject({
  places: field(z.boolean().optional(), { label: 'Show places' }),
  rooms: field(z.boolean().optional(), { label: 'Show rooms' }),
})
const mapFloor = z.strictObject({ ...band, label, picture })
const map = z.strictObject({
  ...envelope('map', 3, id),
  level: field(id.optional(), { label: 'Level', reference: 'places' }),
  source: mapSource.optional(),
  routes: field(id.optional(), { label: 'Routes', reference: 'paths' }),
  picture,
  bounds2D: bounds2D.optional(),
  floors: z.array(mapFloor).superRefine(uniqueIds).optional(),
  fog: fogSettings.optional(),
  markers: markers.optional(),
  legend: z.array(
    z.strictObject({
      id: ownId,
      label: field(id, { label: 'Name', control: 'words' }),
      icon: picture,
      glyph: field(glyphName.optional(), { label: 'Symbol' }),
    }),
  ),
  places: z.array(place),
})
/** A map written in code. Legacy in-memory callers may still set a size at the origin. */
export type MapFile = z.input<typeof map> & { size?: { width: number; height: number } }
/** Resources available when checking map links. */
export type MapReferences = {
  paths: readonly PathsFile[]
  places: readonly PlacesFile[]
  mapGeometry?: readonly { id: string; floors?: MapGeometryFile['floors'] }[]
  sectors3D?: readonly { id: string; sectors?: readonly { region: string; walkable?: boolean | undefined }[] }[]
  scene2D?: readonly { id: string; objects?: readonly { id: string; components?: Record<string, unknown> }[] }[]
  tilemap2D?: readonly { id: string }[]
}

function hasRooms(target: NonNullable<MapReferences[keyof MapReferences]>[number]) {
  if ('floors' in target)
    return target.floors.some(({ areas }) => areas.some((surface) => surface.kind === 'floor' && surface.room))
  if ('sectors' in target) return target.sectors.some((sector) => sector.walkable !== false && sector.region)
  return 'objects' in target && target.objects.some((object) => object.id && object.components?.['area2D'])
}

function bandProblems(floors: { from: number; to: number }[]) {
  return floors.flatMap(({ from, to }, index) => {
    const path = ['floors', index, 'from']
    const fix = 'Use non-overlapping bands with the lower height first.'
    if (from >= to) return [{ path, message: 'must be below the upper height', fix }]
    if (floors.some((other, at) => at < index && from < other.to && to > other.from))
      return [{ path, message: 'overlaps another floor', fix }]
    return []
  })
}

/**
 * Reports invalid map content and references.
 * @param file - Map definition.
 * @param references - Related level, drawing and route files.
 */
export function mapsProblems(file: MapFile, references?: MapReferences) {
  const problems: { path: (string | number)[]; message: string; fix: string }[] = []
  const issue = (path: (string | number)[], message: string, fix: string) => problems.push({ path, message, fix })
  const { source, routes, fog } = file
  if (!file.bounds2D && !source && (file.picture || file.floors?.some((one) => one.picture)))
    issue(['bounds2D'], 'is missing for the picture', 'Set bounds2D or supply a source.')
  if (fog?.mode === 'radius' && !fog.radius) issue(['fog', 'radius'], 'is missing', 'Set a positive radius.')
  problems.push(...bandProblems(file.floors ?? []))
  for (const [index, row] of file.legend.entries())
    if (row.icon && row.glyph) issue(['legend', index, 'glyph'], 'duplicates the icon', 'Choose an icon or a glyph.')
  let rooms = source && source.type !== 'paths' && source.type !== 'tilemap2D'
  if (references && source) {
    const sourceKind = source.type === 'geometry' ? 'mapGeometry' : source.type
    const key = sourceKey(source.type)
    const targetId = Reflect.get(source, key)
    const target = references[sourceKind]?.find((one) => one.id === targetId)
    if (!target) issue(['source', key], `names an unknown ${sourceKind} file "${targetId}"`, 'Choose a listed file.')
    else if (fog?.mode === 'room') rooms = hasRooms(target)
  }
  if (fog?.mode === 'room' && !rooms)
    issue(['fog', 'mode'], 'needs rooms', 'Use a scene, sectors or geometry with rooms.')
  const paths = references?.paths.find((one) => one.id === routes)
  if (references && routes && !paths)
    issue(['routes'], `names an unknown paths file "${routes}"`, 'Use the id of a listed paths file.')
  if (references && file.level && !references.places.some((one) => one.id === file.level))
    issue(['level'], 'names an unknown level', 'Use the id of a listed places file.')
  const seen = new Set<string>()
  for (const list of ['legend', 'places'] as const) {
    for (const [index, entry] of file[list].entries()) {
      if (seen.has(entry.id)) issue([list, index, 'id'], `repeats "${entry.id}"`, 'Give each entry its own id.')
      seen.add(entry.id)
    }
  }
  for (const [index, entry] of file.places.entries()) {
    const at = ['places', index]
    if (entry.reach !== undefined && entry.reach < 0)
      issue([...at, 'reach'], 'is negative', 'Use a reach of zero or more.')
    if (!file.legend.some((one) => one.id === entry.legend))
      issue([...at, 'legend'], `names an unknown legend entry "${entry.legend}"`, 'Use an id from legend.')
    if (paths?.grid) {
      const { rows, cellSize } = paths.grid
      const { x, y } = entry.position2D
      if (!rows[Math.floor(y / cellSize)]?.[Math.floor(x / cellSize)])
        issue([...at, 'position2D'], `is outside the "${paths.id}" grid`, 'Move the place inside the grid.')
    }
    if (paths?.graph && !paths.graph.places.some((one) => one.id === entry.id))
      issue([...at, 'id'], `is missing from "${paths.id}"`, 'Use a place id from graph.places.')
    if (!references || !entry.travel) continue
    const { to, arrive } = entry.travel
    const target = references.places.find((one) => one.id === to)
    if (!target)
      issue([...at, 'travel', 'to'], `names an unknown places file "${to}"`, 'Use the id of a listed places file.')
    else if (!target.doors.some((one) => one.id === arrive))
      issue([...at, 'travel', 'arrive'], `names a missing door "${arrive}"`, `Use a door id from "${to}".`)
  }
  return problems
}

const currentMap = map
  .superRefine((file, check) => {
    for (const { path, message, fix } of mapsProblems(file))
      check.addIssue({ code: 'custom', path, message, params: { fix } })
  })
  .meta({ examples: [{ kind: 'map', format: 3, id: 'region', legend: [], places: [] }] })
function upgradeMap(old: unknown) {
  if (!old || typeof old !== 'object' || Array.isArray(old)) return old
  const { paths, size, ...rest } = old as Record<string, unknown>
  return {
    ...rest,
    ...(paths !== undefined && { source: { type: 'paths', paths }, routes: paths }),
    ...(size !== undefined && { bounds2D: { x: 0, y: 0, ...(typeof size === 'object' ? size : {}) } }),
  }
}
const nameTravel = changeFields({ travel: changeFields({ when: nameConditions }) })
/** Registers maps as content. */
export const mapKind = kind({
  name: 'map',
  format: 3,
  path: contentPath,
  schema: currentMap,
  upgrades: { 1: changeFields({ places: changeEach(nameTravel) }), 2: upgradeMap },
})

export function upgradeInput(file: unknown) {
  const result = upgrade('map', file, mapKind.upgrades)
  return result.ok ? result.value : file
}
/** Reads maps written in code, including older formats, and exposes the current fields to other schemas. */
export const mapSchema = Object.assign(z.preprocess(upgradeInput, currentMap), { shape: currentMap.shape })
