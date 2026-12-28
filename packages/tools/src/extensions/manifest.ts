import { envelope, field, fieldActionSchema, fieldUnits, kind } from '@automataframework/core'
import type { DeepReadonly, FieldAction } from '@automataframework/core'
import { z } from 'zod'

const text = z.string().min(1)
const extensionId = text
  .regex(/^[a-z][a-z0-9-]*$/)
  .refine((name) => name !== 'entity', 'Choose an extension id other than entity.')
const file = text.regex(/^(?:\.\/)?(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*$/, 'Give a file inside this extension.')
const names = z.array(text).optional()
const paths = z.array(file).optional()
const action = fieldActionSchema.shape
const inspectorAction = fieldActionSchema.safeExtend({
  on: field(text, { label: 'Applies to' }),
  id: field(action.id, { label: 'Action id' }),
  label: field(action.label, { label: 'Name' }),
  help: field(action.help, { label: 'Help' }),
  tool: field(action.tool, { label: 'Tool command' }),
  params: field(action.params, { label: 'Command parameters' }),
  set: field(action.set, { label: 'Edits', control: 'commands', unitless: 'A number in a path is a tuple index' }),
}) as z.ZodType<InspectorAction>
const files = z.strictObject({
  module: field(file.optional(), { label: 'Game module' }),
  editor: field(file.optional(), { label: 'Editor module' }),
  tools: field(file.optional(), { label: 'Tool module' }),
  kinds: field(paths, { label: 'Kind schemas' }),
  skills: field(paths, { label: 'Skill files' }),
})
const offers = z.strictObject({
  kinds: field(names, { label: 'Content kinds' }),
  components: field(names, { label: 'Components' }),
  actions: field(names, { label: 'Actions' }),
  effects: field(names, { label: 'Effects' }),
  nodes: field(names, { label: 'Nodes' }),
  shaders: field(names, { label: 'Shaders' }),
  deformers: field(names, { label: 'Figure deformers' }),
  commands: field(names, { label: 'Commands' }),
  state: field(names, { label: 'Saved stores' }),
})
const flag = z.strictObject({
  id: field(text, { label: 'Flag id' }),
  label: field(text, { label: 'Name' }),
  help: field(text.optional(), { label: 'Help' }),
  default: field(z.boolean(), { label: 'On by default' }),
})
const monitor = z.strictObject({
  id: field(text, { label: 'Monitor id' }),
  label: field(text, { label: 'Name' }),
  type: field(z.enum(['graph', 'table']), { label: 'Display' }),
  unit: field(z.enum(fieldUnits).optional(), { label: 'Unit' }),
})
/** Validates an extension manifest. */
export const extensionKind = kind({
  name: 'extension',
  format: 1,
  path: 'extensions/{id}/extension.json',
  schema: z
    .strictObject({
      ...envelope('extension', 1, extensionId),
      label: field(text, { label: 'Name' }),
      version: field(text, { label: 'Version' }),
      framework: field(text, { label: 'Framework version' }),
      needs: field(z.array(extensionId).optional(), { label: 'Required extensions' }),
      files: field(files, { label: 'Files' }),
      offers: field(offers, { label: 'Registrations' }),
      targets: field(z.record(text, z.enum(['strip', 'refuse'])).optional(), { label: 'Export rules' }),
      flags: field(z.array(flag).optional(), { label: 'Presentation flags' }),
      inspectorActions: field(z.array(inspectorAction).optional(), { label: 'Inspector actions' }),
      monitors: field(z.array(monitor).optional(), { label: 'Monitors' }),
    })
    .superRefine(({ id, monitors }, context) => {
      const seen = new Set<string>()
      monitors?.forEach((channel, index) => {
        if (!/^[^.:\s]+:[^.:\s]+$/.test(channel.id) || seen.has(channel.id))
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
/** Associates an inspector action with its target. */
export type InspectorAction = FieldAction & { on: string }
/** Describes an extension and the features it provides. */
export type ExtensionManifest = DeepReadonly<Omit<Description, 'inspectorActions'>> & {
  readonly inspectorActions?: readonly InspectorAction[] | undefined
}
