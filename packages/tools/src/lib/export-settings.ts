import { envelope, field, kind, type Json, type ResourceUID } from '@automataframework/core'
import { z } from 'zod'

export type ExportSettings = {
  format: 1
  id: string
  uid?: ResourceUID | undefined
  kind: 'export'
  targets: Readonly<
    Record<
      string,
      {
        enabled: boolean
        settings?: Json | undefined
        tags?: readonly string[] | undefined
      }
    >
  >
}

const tag = z
  .string()
  .min(1)
  .refine((name) => !['touch', 'debug'].includes(name), 'Only the device can set touch or debug.')
const target = z.strictObject({
  enabled: field(z.boolean(), { label: 'Enabled' }),
  settings: field(z.json().optional(), { label: 'Target settings' }),
  tags: field(z.array(tag).optional(), { label: 'Game tags' }),
})
export const exportKind = kind<ExportSettings>({
  name: 'export',
  format: 1,
  path: 'config/export.json',
  schema: z.strictObject({
    ...envelope('export', 1, z.string().min(1)),
    targets: field(z.record(z.string().min(1), target), { label: 'Export targets' }),
  }),
})
