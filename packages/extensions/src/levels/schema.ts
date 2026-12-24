import { type Content, type Path, type Problem, envelope, field } from '@automataframework/core'
import { z } from 'zod'

const name = z
  .string()
  .min(1)
  .regex(/^\S(?:.*\S)?$/, 'use text without leading or trailing spaces')
const position2D = field(z.strictObject({ x: z.number(), y: z.number() }), {
  label: 'Position',
  unit: 'pixel',
  control: 'vector2D',
})
const place = { id: field(name, { label: 'Id' }), position2D }
const signSchema = z.strictObject({
  ...place,
  words: field(name, { label: 'Words', control: 'words' }),
  repeat: field(z.enum(['once', 'always']), { label: 'Repeat' }),
  reach: field(z.number().nonnegative().optional(), { label: 'Reach', unit: 'pixel' }),
})

export const placesSchema = z
  .strictObject({
    ...envelope('places', 1, name),
    doors: z.array(
      z.strictObject({
        ...place,
        to: field(name, { label: 'Leads to', reference: 'places' }),
        arrive: field(name, { label: 'Arrive at door' }),
      }),
    ),
    checkpoints: z.array(z.strictObject(place)),
    signs: z.array(signSchema),
  })
  .superRefine((file, check) => {
    const seen = new Set<string>()
    for (const list of ['doors', 'checkpoints', 'signs'] as const) {
      for (const [index, { id }] of file[list].entries()) {
        if (seen.has(id))
          check.addIssue({
            code: 'custom',
            path: [list, index, 'id'],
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
const locations = Symbol('locations')
export const placeProblems = {
  kind: 'places',
  locate(file: object, lineOf: (path: Path) => number) {
    Object.defineProperty(file, locations, {
      value: (file as PlacesFile).doors.map((_, index) => ({
        to: lineOf(['doors', index, 'to']),
        arrive: lineOf(['doors', index, 'arrive']),
      })),
      configurable: true,
    })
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
        const line = (room as { [locations]?: { to: number; arrive: number }[] })[locations]?.[index]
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
