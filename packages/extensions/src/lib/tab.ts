import { z } from 'zod'
export const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')
export const tab = (type: string, field = type) =>
  z.strictObject({ type: z.literal(type), id, label: z.string().min(1).optional(), [field]: id })
