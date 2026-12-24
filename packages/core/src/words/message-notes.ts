import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope } from '../fields/shapes.ts'
import { kind } from '../kinds/kind.ts'

const note = z.strictObject({
  /** Which meaning the text has, such as `Open, as a verb, on a door`. */
  context: field(z.string().min(1).optional(), { label: 'Meaning', control: 'longText' }),
  /** Each language then needs words for each of its `pluralCategories`. */
  plurals: field(z.string().min(1).optional(), { label: 'Value that counts' }),
})
const schema = z.strictObject({
  ...envelope('messageNotes', 1, z.string().min(1)),
  /** By the name of a text. */
  texts: z.record(z.string(), note),
})
export type MessageNotes = z.infer<typeof schema>

/**
 * What a translator must know about the texts of one area beyond their words. Paraglide never reads this file. Its
 * place says its id, as for `messages`: `messages/notes.json` is `notes`, and `messages/shop/notes.json` is `shop/notes`.
 */
export const messageNotes = kind({ name: 'messageNotes', format: 1, path: 'messages/{id}.json', schema })
export const isNotesFile = (path: string) => /^messages\/(?:.+\/)?notes\.json$/.test(path)
