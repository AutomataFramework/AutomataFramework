import { envelope, field, kind, type Json, type ResourceUID } from '@automataframework/core'
import { z } from 'zod'

/** Configures game export. */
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
        limits?: z.output<typeof limits> | undefined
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
const limits = z.strictObject({
  triangles: field(z.int().nonnegative().optional(), { label: 'Triangles', unit: 'count' }),
  splats: field(z.int().nonnegative().optional(), { label: 'Splats', unit: 'count' }),
  gpuMegabytes: field(z.number().nonnegative().optional(), { label: 'GPU memory', unit: 'megabyte' }),
  textureMegabytes: field(z.number().nonnegative().optional(), { label: 'Texture memory', unit: 'megabyte' }),
  fileMegabytes: field(z.number().nonnegative().optional(), { label: 'One file', unit: 'megabyte' }),
  totalMegabytes: field(z.number().nonnegative().optional(), { label: 'Whole build', unit: 'megabyte' }),
})
const target = z.strictObject({
  limits: limits.optional(),
  enabled: field(z.boolean(), { label: 'Enabled' }),
  settings: field(z.json().optional(), { label: 'Target settings' }),
  tags: field(z.array(tag).optional(), { label: 'Game tags' }),
})
/** Registers export settings as content. */
export const exportKind = kind<ExportSettings>({
  name: 'export',
  format: 1,
  path: 'config/export.json',
  schema: z.strictObject({
    ...envelope('export', 1, z.string().min(1)),
    targets: field(z.record(z.string().min(1), target), { label: 'Export targets' }),
  }),
})
