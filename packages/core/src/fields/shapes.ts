import { z } from 'zod'
import { field } from './field.ts'
import type { ResourceUID } from './uid.ts'

/** A lowercase identifier starting with a letter, followed by letters, digits or dashes. */
export const slugId: z.ZodString = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')

/** Accepts finite numbers strictly greater than zero. */
export function positiveNumber(): z.ZodNumber {
  return z.number().positive()
}

/** Accepts a share from zero to one, including both endpoints. */
export function unitShare(): z.ZodNumber {
  return z.number().min(0).max(1)
}

/**
 * Accepts an angle in degrees without wrapping it.
 * @param low - Optional inclusive lower bound.
 * @param high - Optional inclusive upper bound.
 */
export function angleDegrees(low?: number, high?: number): z.ZodNumber {
  let angle = z.number()
  if (low !== undefined) angle = angle.min(low)
  if (high !== undefined) angle = angle.max(high)
  return angle
}

const uid = z.string().regex(/^uid:\/\/[0-9a-f][0-9a-v]{12}$/) as unknown as z.ZodType<ResourceUID, ResourceUID>
/** The name of a file that never changes. A value in code has none, and nobody edits it. */
export const fileUid = field(uid.optional(), { label: 'Lasting name', control: 'hidden' })

/**
 * The lines that every content file starts with, for a kind's schema. The type of `format` takes any number, because
 * a value in an older format is read forward first.
 * @param kind - Content kind name.
 * @param format - Current format version.
 * @param id - Schema for the resource ID.
 */
export function envelope<Kind extends string, Format extends number, Id extends z.ZodType>(
  kind: Kind,
  format: Format,
  id: Id,
) {
  const line = z.literal(format) as unknown as z.ZodType<Format, number>
  return {
    format: field(line, { label: 'Format', control: 'hidden' }),
    id: field(id, { label: 'Id' }),
    uid: fileUid,
    kind: field(z.literal(kind), { label: 'Kind', control: 'hidden' }),
  }
}

type RecordId = z.ZodType<string, string | undefined> & { _zod: { optin: 'optional' } }
/**
 * The id of one record in a list, such as a line of a talk. Every record in a file has one. The type lets code leave it
 * out, because reading a value of an older format gives each record its id.
 */
export const recordId = field(slugId, { label: 'Id' }) as unknown as RecordId

/**
 * For `superRefine` on a list: each record needs an id of its own.
 * @param rows - Records whose IDs must differ.
 * @param check - Receives duplicate ID issues.
 */
export function uniqueIds(rows: readonly { id: string }[], check: z.RefinementCtx): void {
  const seen = new Set<string>()
  for (const [index, row] of rows.entries()) {
    if (seen.has(row.id))
      check.addIssue({
        code: 'custom',
        path: [index, 'id'],
        message: `The id "${row.id}" is in this list twice.`,
        params: { sentence: true, fix: 'Give each entry its own id.' },
      })
    seen.add(row.id)
  }
}
