import { envelope, field, fieldUnits, kind, type DeepReadonly, type FieldAction } from '@automataframework/core'
import { z } from 'zod'

const text = z.string().min(1)
const id = text
  .regex(/^[a-z][a-z0-9-]*$/)
  .refine((name) => name !== 'entity', 'Choose an extension id other than entity.')
const file = text.regex(/^(?:\.\/)?(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*$/, 'Give a file inside this extension.')
const names = z.array(text).optional()
const files = z.array(file).optional()
export const extensionKind = kind({
  name: 'extension',
  format: 1,
  path: 'extensions/{id}/extension.json',
  schema: z.strictObject({
    ...envelope('extension', 1, id),
    label: field(text, { label: 'Name' }),
    version: field(text, { label: 'Version' }),
    framework: field(text, { label: 'Framework version' }),
    needs: field(z.array(id).optional(), { label: 'Required extensions' }),
    files: field(
      z.strictObject({
        module: field(file.optional(), { label: 'Game module' }),
        editor: field(file.optional(), { label: 'Editor module' }),
        tools: field(file.optional(), { label: 'Tool module' }),
        kinds: field(files, { label: 'Kind schemas' }),
        skills: field(files, { label: 'Skill files' }),
      }),
      { label: 'Files' },
    ),
    offers: field(
      z.strictObject({
        kinds: field(names, { label: 'Content kinds' }),
        components: field(names, { label: 'Components' }),
        actions: field(names, { label: 'Actions' }),
        effects: field(names, { label: 'Effects' }),
        nodes: field(names, { label: 'Nodes' }),
        shaders: field(names, { label: 'Shaders' }),
        commands: field(names, { label: 'Commands' }),
        state: field(names, { label: 'Saved stores' }),
      }),
      { label: 'Registrations' },
    ),
    targets: field(z.record(text, z.enum(['strip', 'refuse'])).optional(), { label: 'Export rules' }),
    flags: field(
      z
        .array(
          z.strictObject({
            id: field(text, { label: 'Flag id' }),
            label: field(text, { label: 'Name' }),
            help: field(text.optional(), { label: 'Help' }),
            default: field(z.boolean(), { label: 'On by default' }),
          }),
        )
        .optional(),
      { label: 'Presentation flags' },
    ),
    inspectorActions: field(
      z
        .array(
          z.looseObject({
            on: field(text, { label: 'Applies to' }),
            id: field(text, { label: 'Action id' }),
            label: field(text, { label: 'Name' }),
          }),
        )
        .optional(),
      { label: 'Inspector actions' },
    ),
    monitors: field(
      z
        .array(
          z.object({
            id: field(text, { label: 'Monitor id' }),
            label: field(text, { label: 'Name' }),
            type: field(z.enum(['graph', 'table']), { label: 'Display' }),
            unit: field(z.enum(fieldUnits).optional(), { label: 'Unit' }),
          }),
        )
        .optional(),
      { label: 'Monitors' },
    ),
  }),
})
type Description = z.output<typeof extensionKind.schema>
export type ExtensionManifest = DeepReadonly<Omit<Description, 'inspectorActions'>> & {
  readonly inspectorActions?: readonly (FieldAction & { on: string })[] | undefined
}
