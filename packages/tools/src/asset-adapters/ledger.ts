import { z } from 'zod'
import { nodeFolder } from '../lib/node-folder.ts'
import { provenanceSchema } from './contract/contract.ts'

const common = { hash: z.string(), seed: z.int() }
export const saved = z.union([
  z.object({ ...common, status: z.literal('pending'), taskId: z.string().min(1) }),
  z.object({
    ...common,
    status: z.enum(['fetched', 'prepared']),
    files: z.array(z.string()),
    rawSha256: z.array(z.string()),
    provenance: provenanceSchema,
    at: z.iso.date(),
  }),
])

const file = 'SOURCE.provenance.json'
const entry = provenanceSchema.extend({
  adapter: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  at: z.iso.date(),
  rawSha256: z.array(z.string().regex(/^[a-f0-9]{64}$/)).min(1),
})
const ledger = z.strictObject({
  format: z.literal(1),
  assets: z.record(z.string().regex(/^[\w-]+\.[\w-]+$/), entry),
})
type Ledger = z.output<typeof ledger>

function validate(value: unknown) {
  const result = ledger.safeParse(value)
  if (!result.success) throw Error('Check the source records in ' + file + '.')
  return result.data
}

export async function readLedger(root: string): Promise<Ledger> {
  let bytes: Uint8Array
  try {
    bytes = await nodeFolder(root).read(file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { format: 1, assets: {} }
    throw error
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw Error('Check the JSON in ' + file + '.')
  }
  return validate(parsed)
}

export async function writeLedger(root: string, records: Ledger, redact: (text: string) => string) {
  function guard(value: string) {
    if (redact(value) !== value) throw Error('Remove secrets before writing ' + file + '.')
  }
  const text =
    JSON.stringify(
      validate(records),
      (key, value: unknown) => {
        guard(key)
        if (typeof value === 'string') guard(value)
        if (!value || typeof value !== 'object' || Array.isArray(value)) return value
        return Object.fromEntries(Object.entries(value).toSorted(([left], [right]) => (left < right ? -1 : 1)))
      },
      2,
    ) + '\n'
  guard(text)
  await nodeFolder(root).writeWhole(file, new TextEncoder().encode(text))
}
