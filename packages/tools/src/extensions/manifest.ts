import {
  envelope,
  fieldActionSchema,
  fieldUnits,
  kind,
  type DeepReadonly,
  type FieldAction,
} from '@automataframework/core'
import { z } from 'zod'

const text = z.string().min(1)
const extensionId = text
  .regex(/^[a-z][a-z0-9-]*$/)
  .refine((name) => name !== 'entity', 'Choose an extension id other than entity.')
const file = text.regex(/^(?:\.\/)?(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*$/, 'Give a file inside this extension.')
const names = z.array(text).optional()
const files = z.array(file).optional()
export const extensionKind = kind({
  name: 'extension',
  format: 1,
  path: 'extensions/{id}/extension.json',
  schema: z
    .strictObject({
      ...envelope('extension', 1, extensionId),
      label: text,
      version: text,
      framework: text,
      needs: z.array(extensionId).optional(),
      files: z.strictObject({
        module: file.optional(),
        editor: file.optional(),
        tools: file.optional(),
        kinds: files,
        skills: files,
      }),
      offers: z.strictObject({
        kinds: names,
        components: names,
        actions: names,
        effects: names,
        nodes: names,
        shaders: names,
        commands: names,
        state: names,
      }),
      targets: z.record(text, z.enum(['strip', 'refuse'])).optional(),
      flags: z.array(z.strictObject({ id: text, label: text, help: text.optional(), default: z.boolean() })).optional(),
      inspectorActions: z.array(fieldActionSchema.safeExtend({ on: text }) as z.ZodType<InspectorAction>).optional(),
      monitors: z
        .array(
          z.strictObject({
            id: text,
            label: text,
            type: z.enum(['graph', 'table']),
            unit: z.enum(fieldUnits).optional(),
          }),
        )
        .optional(),
    })
    .superRefine(({ id, monitors }, context) => {
      const seen = new Set<string>()
      monitors?.forEach((channel, index) => {
        if (!channel.id.startsWith(id + ':') || !/^[^.:\s]+:[^.:\s]+$/.test(channel.id) || seen.has(channel.id))
          context.addIssue({
            code: 'custom',
            path: ['monitors', index, 'id'],
            message: 'Use a unique monitor id like "' + id + ':count" with one colon and no dot.',
          })
        seen.add(channel.id)
      })
    }),
})
type Description = z.output<typeof extensionKind.schema>
export type InspectorAction = FieldAction & { on: string }
export type ExtensionManifest = DeepReadonly<Omit<Description, 'inspectorActions'>> & {
  readonly inspectorActions?: readonly InspectorAction[] | undefined
}
