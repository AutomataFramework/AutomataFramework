import { z } from 'zod'
import { capabilities } from './contract.ts'
import { routerModel } from './router-model.ts'

const text = z.string().trim().min(1)
const dollars = z.number().finite().nonnegative()
const prefer = z.partialRecord(z.enum(capabilities), z.array(text))
const shared = {
  format: z.literal(1),
  prefer: prefer.optional(),
  budgetUsd: dollars.optional(),
}
export const projectSchema = z.strictObject({
  ...shared,
  off: z.array(text).optional(),
  models: z.record(text, text).optional(),
  promptSuffix: z.partialRecord(z.enum(capabilities), text).optional(),
})
const command = z.array(text).min(1)
const httpUrl = z.url({ protocol: /^https?$/ })
const common = {
  apiKey: text.optional(),
  model: text.optional(),
  clearance: text.optional(),
  acceptedTerms: z.iso.date().optional(),
}
const bridge = {
  ...common,
  capabilities: z.array(z.enum(capabilities)).min(1),
  source: z.enum(['stock', 'generated']).default('generated'),
  perCallUsd: dollars,
}
const adapterSchema = z.union([
  z.strictObject({
    ...common,
    models: z.record(text, routerModel).optional(),
    baseUrl: httpUrl.optional(),
    allowRemote: z.boolean().optional(),
    workflow: text.optional(),
    command: command.optional(),
    perCallUsd: dollars.optional(),
  }),
  z.strictObject({ ...bridge, kind: z.literal('cli'), command }),
  z.strictObject({
    ...bridge,
    kind: z.literal('mcp'),
    server: z.union([z.strictObject({ command }), z.strictObject({ url: httpUrl })]),
    tool: text,
    arguments: z.record(text, z.json()),
  }),
])
export const globalSchema = z.strictObject({
  ...shared,
  adapters: z.record(text, adapterSchema).optional(),
})
export type BridgeConfig = Extract<z.output<typeof adapterSchema>, { kind: string }>
