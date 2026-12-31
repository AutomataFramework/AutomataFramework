import { z } from 'zod'
import type { AssetAdapter } from '../asset-adapters/contract/contract.ts'

export const builtinAdapters: readonly AssetAdapter[] = []

const text = z.string().trim().min(1)
const flag = z.boolean().optional()
export const input = z.object({
  brief: text.describe('Brief id or id.class.'),
  adapter: text.optional(),
  pick: text.optional().describe('Stock source:id.'),
  query: text.optional(),
  model: text.optional(),
  seed: z.coerce.number().int().min(0).max(0xffffffff).optional(),
  input: z.union([text, z.array(text)]).optional(),
  remesh: z.coerce.number().int().positive().optional(),
  confirm: z.coerce.number().nonnegative().optional().describe('Maximum dollars to spend.'),
  clearance: text.optional(),
  rig: flag,
  estimate: flag,
  dryRun: flag,
  skipStock: flag,
  again: flag,
})
