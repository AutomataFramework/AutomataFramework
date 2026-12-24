import { z } from 'zod'
import { field } from '../fields/field.ts'
import { kind } from '../kinds/kind.ts'

const words = field(z.string(), { label: 'Words', control: 'words' })
const parts = z.array(z.string())
/** A text that changes with a value, in the message format of Paraglide. */
const variant = z.strictObject({
  declarations: field(parts.optional(), { label: 'Values' }),
  selectors: field(parts.optional(), { label: 'Chosen by' }),
  match: field(z.record(z.string(), words), { label: 'Words for each case', control: 'words' }),
})

/**
 * The words of one language in one area, by the name of each text. The bytes belong to Paraglide, so such a file has no
 * `format`, `id`, `uid` or `kind` line. Its place says them: `messages/shop/en.json` has the id `shop/en`.
 */
export const messagesKind = kind({
  name: 'messages',
  format: 1,
  path: 'messages/{id}.json',
  schema: z.record(z.string(), field(z.union([words, z.array(variant)]), { label: 'Words', control: 'words' })),
})
