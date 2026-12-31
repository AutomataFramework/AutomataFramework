import { z } from 'zod'
import { nodeFolder } from '../lib/node-folder.ts'
import { provenanceSchema, type Provenance } from './contract/contract.ts'

const file = 'SOURCE.provenance.json'
const ledger = z.record(z.string().min(1), provenanceSchema)

function validate(value: unknown) {
  const result = ledger.safeParse(value)
  if (!result.success) throw Error('Check the source records in ' + file + '.')
  return result.data
}

export async function readLedger(root: string): Promise<Record<string, Provenance>> {
  let bytes: Uint8Array
  try {
    bytes = await nodeFolder(root).read(file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw error
  }
  const text = new TextDecoder().decode(bytes)
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw Error('Check the JSON in ' + file + '.')
  }
  return validate(parsed)
}

export async function writeLedger(
  root: string,
  entries: Readonly<Record<string, Provenance>>,
  redact: (text: string) => string,
) {
  const checked = validate(entries)
  function guard(value: string) {
    if (redact(value) !== value) throw Error('Remove secrets before writing ' + file + '.')
  }
  const ordered = Object.fromEntries(
    Object.keys(checked)
      .toSorted()
      .map((key) => {
        guard(key)
        const record = checked[key]!
        for (const value of Object.values(record)) if (typeof value === 'string') guard(value)
        return [key, record]
      }),
  )
  const text = JSON.stringify(ordered, null, 2) + '\n'
  guard(text)
  await nodeFolder(root).writeWhole(file, new TextEncoder().encode(text))
}
