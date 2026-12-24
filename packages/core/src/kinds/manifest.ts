import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, fileUid } from '../fields/shapes.ts'
import { isObject } from '../lib/json.ts'
import { kind } from './kind.ts'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')

const kindName = z
  .string()
  .regex(/^[a-z][a-z0-9-]*(?:[23]D)?$/, 'use a lowercase name with an optional 2D or 3D ending')
const file = z.string().min(1)
const pixels = z.number().int().positive()

/** The settings that a tag in `overrides` may replace. */
const settings = {
  name: field(z.string().min(1), { label: 'Name' }),
  /** The part of the world always seen, whole on every screen, in the game's own pixels. */
  size: field(z.tuple([pixels, pixels]), { label: 'Size', unit: 'pixel', control: 'vector2D' }),
  look3D: field(z.string().min(1), { label: '3D look' }),
  /** Which ways a screen of another shape shows more of the world: `both` when left out; `none` keeps one screen. */
  grows: field(z.enum(['both', 'wider', 'taller', 'none']), { label: 'Grows' }),
  /** Which ways a touch device may be held. */
  orientations: field(z.enum(['landscape', 'portrait', 'both']), { label: 'Ways to hold' }),
  /** Whether the game asks to enter full screen before play. */
  fullscreen: field(z.enum(['required', 'optional']), { label: 'Full screen' }),
  languages: field(z.array(z.string().min(2)).min(1), { label: 'Languages' }),
  start: field(z.enum(['menu', 'play']), { label: 'Starts with' }),
}
const override = z.strictObject(settings).partial()
/** The settings that a tag may replace. Never the lists of kinds, files, assets and extensions. */
export type ManifestOverride = z.infer<typeof override>

const { kind: _kind, ...lines } = envelope('manifest', 2, id)
const manifestSchema = z.object({
  ...lines,
  ...settings,
  look3D: settings.look3D.optional(),
  grows: settings.grows.optional(),
  orientations: settings.orientations.default('both'),
  fullscreen: settings.fullscreen.default('optional'),
  /** A tag, such as `mobile`, and the settings that replace the ones above while it holds. */
  overrides: z.record(z.string().min(1), override).optional(),
  /** A language, and the way it is written. A language with no entry is `ltr`. */
  direction: field(z.record(z.string().min(2), z.enum(['ltr', 'rtl'])).optional(), { label: 'Writing direction' }),
  extensions: field(
    z
      .array(id)
      .superRefine((names, context) => {
        for (const [index, name] of names.entries())
          if (names.indexOf(name) !== index)
            context.addIssue({
              code: 'custom',
              path: [index],
              message: `"${name}" is listed twice.`,
              params: { fix: 'List each extension once.', sentence: true },
            })
      })
      .default([]),
    { label: 'Extensions' },
  ),
  /** What to do with an extension for one export target. A target with no entry follows the extension's own file. */
  extensionTargets: field(z.record(id, z.record(id, z.enum(['strip', 'refuse']))).optional(), {
    label: 'Extensions by export target',
  }),
  /** The game's own kinds of file, each with its shape as a JSON Schema file under `content/kinds/`. */
  kinds: field(z.record(kindName, file).optional(), { label: 'Own kinds' }),
  /** `episode`: the file is read when that episode is played, for a game loaded with `later`. */
  content: z.array(
    z.object({
      id: field(id, { label: 'Id' }),
      uid: fileUid,
      kind: field(kindName, { label: 'Kind' }),
      path: field(file, { label: 'File' }),
      episode: field(id.optional(), { label: 'Episode' }),
    }),
  ),
  assets: z.array(
    z.object({
      id: field(id, { label: 'Id' }),
      uid: fileUid,
      kind: field(z.enum(['image', 'sound', 'font', 'model3D']), { label: 'Kind' }),
      surface: field(z.enum(['mesh', 'splat']).optional(), { label: 'Surface' }),
      role: field(z.enum(['figure', 'piece']).optional(), { label: 'Role' }),
      path: field(file, { label: 'File' }),
    }),
  ),
})
// Games may leave the screen settings out. A loaded game always has both values.
export type Manifest = z.input<typeof manifestSchema>
export type LoadedManifest = z.output<typeof manifestSchema>

type KindRow = { kind: string; path: string }
/** Format 1 listed the game's own kinds. A list that names one twice stays a list, and `explain` says so. */
function kindsByName(old: unknown): unknown {
  const listed = z
    .array(z.object({ kind: z.string(), path: z.string() }))
    .safeParse((old as { kinds?: unknown }).kinds).data
  if (!listed || twice(listed) >= 0) return old
  return { ...(old as object), kinds: Object.fromEntries(listed.map((row) => [row.kind, row.path])) }
}
const twice = (rows: readonly KindRow[]) =>
  rows.findIndex((row, index) => rows.findIndex((other) => other.kind === row.kind) !== index)

/** `automata.json`: what a game is and which files it loads. Formats may change. */
export const manifestKind = kind({
  name: 'manifest',
  format: 2,
  path: 'automata.json',
  schema: manifestSchema,
  upgrades: { 1: kindsByName },
  explain({ path }, old) {
    const rows = path.length === 1 && path[0] === 'kinds' && isObject(old) ? old.kinds : undefined
    if (!Array.isArray(rows)) return undefined
    const index = twice(rows)
    if (index < 0) return undefined
    const message = `The kind "${rows[index].kind}" is listed twice.`
    return { path: ['kinds', index, 'kind'], message, fix: 'List each kind once.' }
  },
})

/** What every content file starts with. */
export const envelopeSchema = z.looseObject({ format: z.number().int().positive(), id, uid: fileUid, kind: kindName })
