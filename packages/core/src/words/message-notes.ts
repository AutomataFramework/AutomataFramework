import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope } from '../fields/shapes.ts'
import { kind } from '../kinds/kind.ts'
import { isObject } from '../lib/json.ts'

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
/** Supplies usage notes for translated messages. */
export type MessageNotes = z.infer<typeof schema>

/**
 * What a translator must know about the texts of one area beyond their words. Paraglide never reads this file. Its
 * place says its id, as for `messages`: `messages/notes.json` is `notes`, and `messages/shop/notes.json` is `shop/notes`.
 */
export const messageNotes = kind({ name: 'messageNotes', format: 1, path: 'messages/{id}.json', schema })
/** Whether a file of `messages/` holds notes and no words. Its name says it. */
export const isNotesFile = (path: string) => /^messages\/(?:.+\/)?notes\.json$/.test(path)
const notesIdOf = (path: string) => path.slice('messages/'.length, -'.json'.length)

/** Whether `file` holds the notes that belong at `path`. With another id or kind it may be a copy, so nothing saves it. */
export const isNotes = (path: string, file: unknown): file is Readonly<Record<string, unknown>> & { id: string } =>
  isNotesFile(path) && isObject(file) && file.kind === messageNotes.name && file.id === notesIdOf(path)
