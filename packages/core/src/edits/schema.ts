import { z } from 'zod'
import { contentStep } from '../fields/field.ts'
import type { HeldBatch, Transaction } from './types.ts'

const text = z.string().min(1)
const neighbour = z.string().nullable()
const place = { file: text, path: z.array(contentStep) }
const value = z.json()
const cell = z.strictObject({ index: z.number().int().nonnegative(), from: z.number(), to: z.number() })

const op = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('set'), ...place, from: value.optional(), to: value.optional() }),
  z.strictObject({ op: z.literal('insert'), ...place, value, after: neighbour }),
  z.strictObject({ op: z.literal('remove'), ...place, value, after: neighbour }),
  z.strictObject({ op: z.literal('move'), ...place, id: text, from: neighbour, to: neighbour }),
  z.strictObject({ op: z.literal('setCells'), ...place, cells: z.array(cell) }),
  z.strictObject({ op: z.literal('createFile'), file: text, value }),
  z.strictObject({ op: z.literal('deleteFile'), file: text, value }),
  z.strictObject({ op: z.literal('renameFile'), file: text, to: text }),
])

/** The ops of an edit that somebody wrote as JSON. */
export const opsSchema = z.array(op).min(1)

const group = z.strictObject({ id: text, label: text })
const transactionSchema = z.strictObject({
  id: text,
  base: z.number().int().nonnegative(),
  author: text,
  label: text,
  group: group.optional(),
  ops: z.array(op),
  blobs: z.array(z.string().regex(/^[0-9a-f]{64}$/)).optional(),
}) as unknown as z.ZodType<Transaction>

/** Validates a batch of transactions held for later use. */
export const heldBatchSchema = z.strictObject({
  format: z.literal(1),
  id: text,
  label: text,
  author: text,
  made: text,
  transactions: z.array(transactionSchema),
}) as unknown as z.ZodType<HeldBatch>
