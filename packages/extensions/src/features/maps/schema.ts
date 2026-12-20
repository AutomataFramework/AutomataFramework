import { z } from 'zod'
import type { PlacesFile } from '../levels/schema.ts'
import type { PathsFile } from '../paths-schema/schema.ts'
import { ruleCondition as condition } from '@automataframework/core'

const id = z.string().min(1)
const place = z.strictObject({
  id,
  name: id,
  position2D: z.strictObject({ x: z.number(), y: z.number() }),
  legend: id,
  reach: z.number().optional(),
  found: z.boolean().optional(),
  travel: z.strictObject({ to: id, arrive: id, when: z.array(condition).optional() }).optional(),
})
const map = z.strictObject({
  format: z.literal(1),
  kind: z.literal('map'),
  id,
  picture: id.optional(),
  paths: id.optional(),
  size: z.strictObject({ width: z.number().positive(), height: z.number().positive() }).optional(),
  legend: z.array(z.strictObject({ id, label: id, icon: id })),
  places: z.array(place),
})
export type MapFile = z.infer<typeof map>
export type MapReferences = { paths: readonly PathsFile[]; places: readonly PlacesFile[] }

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

export const mapSchema = map.superRefine((file, check) => {
  for (const { path, message, fix } of mapsProblems(file))
    check.addIssue({ code: 'custom', path, message, params: { fix } })
})
