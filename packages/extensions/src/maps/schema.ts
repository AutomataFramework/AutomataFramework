import { z } from 'zod'
import type { PlacesFile } from '../levels/schema.ts'
import type { PathsFile } from '../paths/schema.ts'
import { changeEach, changeFields, conditionList, envelope, field, kind, nameConditions } from '@automataframework/core'

const id = z.string().min(1)
const ownId = field(id, { label: 'Id' })
const length = z.number().positive()
const place = z.strictObject({
  id: ownId,
  name: field(id, { label: 'Name', control: 'words' }),
  position2D: field(z.strictObject({ x: z.number(), y: z.number() }), {
    label: 'Position',
    unit: 'pixel',
    control: 'vector2D',
  }),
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
const map = z.strictObject({
  ...envelope('map', 2, id),
  picture: field(id.optional(), { label: 'Picture', reference: 'image' }),
  paths: field(id.optional(), { label: 'Paths file', reference: 'paths' }),
  size: z
    .strictObject({
      width: field(length, { label: 'Width', unit: 'pixel' }),
      height: field(length, { label: 'Height', unit: 'pixel' }),
    })
    .optional(),
  legend: z.array(
    z.strictObject({
      id: ownId,
      label: field(id, { label: 'Name', control: 'words' }),
      icon: field(id, { label: 'Picture', reference: 'image' }),
    }),
  ),
  places: z.array(place),
})
/** A map as code may write it, with or without the ids of its conditions. */
export type MapFile = z.input<typeof map>
/** Collects path and place resources referenced by maps. */
export type MapReferences = { paths: readonly PathsFile[]; places: readonly PlacesFile[] }

/**
 * Reports invalid map content and references.
 * @param file - Map definition.
 * @param references - Related paths and places.
 */
export function mapsProblems(file: MapFile, references?: MapReferences) {
  const problems: { path: (string | number)[]; message: string; fix: string }[] = []
  const issue = (path: (string | number)[], message: string, fix: string) => problems.push({ path, message, fix })
  if (!file.picture && !file.paths) issue([], 'has no map', 'Name a "picture" or a "paths" file.')
  const paths = references?.paths.find((one) => one.id === file.paths)
  if (references && file.paths && !paths)
    issue(['paths'], `names an unknown paths file "${file.paths}"`, 'Use the id of a listed paths file.')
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

/** Validates map resources. */
export const mapSchema = map
  .superRefine((file, check) => {
    for (const { path, message, fix } of mapsProblems(file))
      check.addIssue({ code: 'custom', path, message, params: { fix } })
  })
  .meta({ examples: [{ kind: 'map', format: 2, id: 'region', picture: 'land', legend: [], places: [] }] })
const nameTravel = changeFields({ travel: changeFields({ when: nameConditions }) })
/** Registers maps as content. */
export const mapKind = kind({
  name: 'map',
  format: 2,
  path: 'content/{id}.json',
  schema: mapSchema,
  upgrades: { 1: changeFields({ places: changeEach(nameTravel) }) },
})
