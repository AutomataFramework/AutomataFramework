import { kind, envelope, field } from '@automataframework/core'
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

/** Validates doors, checkpoints and signs. */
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

/** Stores the interactive places in a level. */
export type PlacesFile = z.infer<typeof placesSchema>
/** Describes a positioned sign for proximity checks. */
export type SignThing = z.infer<typeof signSchema>

export const placesKind = kind({
  name: 'places',
  format: 1,
  path: 'content/{id}.json',
  schema: placesSchema,
  check(room, project) {
    const file = project.find('places', room.id)!
    return room.doors.flatMap(({ to, arrive }, index) => {
      const key = project.find('places', to)
      const target = key ? (project.file(key) as PlacesFile | undefined) : undefined
      if (!target || !Array.isArray(target.doors) || target.doors.some((door) => door?.id === arrive)) return []
      return [
        {
          file,
          path: ['doors', index, 'arrive'],
          message: `"${to}" has no door "${arrive}".`,
          fix: `Set "arrive" to a door id in ${key}.`,
        },
      ]
    })
  },
})
