import { z } from 'zod'
import type { Problem } from '../../lib/result.ts'
import type { Content } from '../content/load.ts'
import type { Path } from '../extensions/extensions.ts'

const name = z
  .string()
  .min(1)
  .regex(/^\S(?:.*\S)?$/, 'use text without leading or trailing spaces')
const place = { id: name, position2D: z.strictObject({ x: z.number(), y: z.number() }) }
const signSchema = z.strictObject({
  ...place,
  words: name,
  repeat: z.enum(['once', 'always']),
  reach: z.number().nonnegative().optional(),
})

export const placesSchema = z
  .strictObject({
    format: z.literal(1),
    kind: z.literal('places'),
    id: name,
    doors: z.array(z.strictObject({ ...place, to: name, arrive: name })),
    checkpoints: z.array(z.strictObject(place)),
    signs: z.array(signSchema),
  })
  .superRefine((file, check) => {
    const seen = new Set<string>()
    for (const field of ['doors', 'checkpoints', 'signs'] as const) {
      for (const [index, { id }] of file[field].entries()) {
        if (seen.has(id))
          check.addIssue({
            code: 'custom',
            path: [field, index, 'id'],
            message: `repeats the place id "${id}"`,
            params: { fix: 'Give each door, checkpoint and sign its own id.' },
          })
        seen.add(id)
      }
    }
  })

export type PlacesFile = z.infer<typeof placesSchema>
export type SignThing = z.infer<typeof signSchema>

// Keep just the link locations. A later episode or a live edit can invalidate a door in an earlier file.
const locations = new WeakMap<object, { to: number; arrive: number }[]>()
export const placeProblems = {
  kind: 'places',
  locate(file: object, lineOf: (path: Path) => number) {
    locations.set(
      file,
      (file as PlacesFile).doors.map((_, index) => ({
        to: lineOf(['doors', index, 'to']),
        arrive: lineOf(['doors', index, 'arrive']),
      })),
    )
  },
  problems({ manifest, files }: Content): Problem[] {
    const rooms = new Map(
      manifest.content.filter((entry) => entry.kind === 'places').map((entry) => [entry.id, entry.path]),
    )
    const loaded = (id: string) => (Object.hasOwn(files, id) ? (files[id] as PlacesFile) : undefined)
    const problems: Problem[] = []
    for (const [id, file] of rooms) {
      const room = loaded(id)
      if (!room) continue
      for (const [index, { to, arrive }] of room.doors.entries()) {
        const line = locations.get(room)?.[index]
        const target = loaded(to)
        if (!rooms.has(to))
          problems.push({
            file,
            line: line?.to ?? 1,
            message: `No places file named "${to}" is listed.`,
            fix: 'Set "to" to the id of a listed places file.',
          })
        else if (target && !target.doors.some((one) => one.id === arrive))
          problems.push({
            file,
            line: line?.arrive ?? 1,
            message: `"${to}" has no door "${arrive}".`,
            fix: `Set "arrive" to a door id in ${rooms.get(to)}.`,
          })
      }
    }
    return problems
  },
}
