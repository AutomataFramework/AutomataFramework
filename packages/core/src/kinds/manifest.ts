import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, fileUid } from '../fields/shapes.ts'
import { isObject } from '../lib/json.ts'
import { closeName } from './close-names.ts'
import { kind } from './kind.ts'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')

const kindName = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]*(?:[A-Z][a-z][a-z0-9]*)*(?:[23]D)?$/,
    'start with a lowercase word and use an optional 2D or 3D ending',
  )
const file = z.string().min(1)
const pixels = z.number().int().positive()
const language = z
  .string()
  .min(2)
  .refine((name) => name !== 'notes', {
    message: '"notes" is not a language, because messages/notes.json holds the notes for translators.',
    params: { fix: 'Take "notes" out of "languages".', sentence: true },
  })

const look = { schema: z.string().min(1), note: { label: '3D look' } }
/** Which ways a screen of another shape shows more of the world: `both` when left out; `none` keeps one screen. */
const grows = { schema: z.enum(['both', 'wider', 'taller', 'none']), note: { label: 'Grows' } }
/** Which ways a touch device may be held. */
const orientations = { schema: z.enum(['landscape', 'portrait', 'both']), note: { label: 'Ways to hold' } }
/** Whether the game asks to enter full screen before play. */
const fullscreen = { schema: z.enum(['required', 'optional']), note: { label: 'Full screen' } }
/** The settings that a tag in `overrides` may replace. */
const settings = {
  name: field(z.string().min(1), { label: 'Name' }),
  /** The part of the world always seen, whole on every screen, in the game's own pixels. */
  size: field(z.tuple([pixels, pixels]), { label: 'Size', unit: 'pixel', control: 'vector2D' }),
  look3D: field(look.schema, look.note),
  grows: field(grows.schema, grows.note),
  orientations: field(orientations.schema, orientations.note),
  fullscreen: field(fullscreen.schema, fullscreen.note),
  languages: field(z.array(language).min(1), { label: 'Languages' }),
  start: field(z.enum(['menu', 'play']), { label: 'Starts with' }),
}
const override = z.strictObject(settings).partial()
/** The settings that a tag may replace. Never the lists of kinds, files, assets and extensions. */
export type ManifestOverride = z.infer<typeof override>
const replaceable = Object.keys(settings)

/** The six export targets, then the two tags that `startGame` applies. A later tag wins, so the order is kept. */
export const builtInTags = Object.freeze([
  'web',
  'itch',
  'ruken',
  'wavedash',
  'desktop',
  'mobile',
  'touch',
  'debug',
] as const)

/**
 * The manifest as one run reads it. Each tag replaces whole settings, in the order of `tags`, and a later one wins.
 * @param manifest - Base manifest with possible overrides.
 * @param tags - Active override tags.
 */
export function applyOverrides<
  Given extends { overrides?: Readonly<Record<string, Readonly<ManifestOverride>>> | undefined },
>(manifest: Given, tags: readonly string[]): Given {
  const { overrides = {} } = manifest
  const replaced = tags
    .filter((tag) => Object.hasOwn(overrides, tag))
    .flatMap((tag) => Object.entries(overrides[tag]!))
    .filter(([name, value]) => replaceable.includes(name) && value !== undefined)
  return { ...manifest, ...Object.fromEntries(replaced) }
}

const { kind: _kind, ...lines } = envelope('manifest', 2, id)
const manifestSchema = z.object({
  ...lines,
  ...settings,
  look3D: field(look.schema.optional(), look.note),
  grows: field(grows.schema.optional(), grows.note),
  orientations: field(orientations.schema.optional(), orientations.note),
  fullscreen: field(fullscreen.schema.optional(), fullscreen.note),
  /** A tag, such as `mobile`, and the settings that replace the ones above while it holds. */
  overrides: z.record(z.string().min(1), override).optional(),
  /** Credit lines from the clips in this export, in display order. */
  attributions: field(z.array(z.string()).readonly().optional(), { label: 'Attributions' }),
  /** A language, and the way it is written. A language with no entry is `ltr`. */
  direction: field(z.record(z.string().min(2), z.enum(['ltr', 'rtl'])).optional(), { label: 'Writing direction' }),
  extensions: field(
    z
      .array(z.string().regex(/^!?(?:@[a-z0-9_-]+\/)?[a-z][a-z0-9._-]*$/))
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
      sha256: field(
        z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .optional(),
        { label: 'SHA-256', control: 'hidden' },
      ),
      bytes: field(z.int().nonnegative().optional(), { label: 'Bytes', unit: 'count', control: 'hidden' }),
      role: field(z.enum(['figure', 'piece']).optional(), { label: 'Role' }),
      path: field(file, { label: 'File' }),
    }),
  ),
})
export type CheckedManifest = z.output<typeof manifestSchema>
/** What a game that leaves these out gets. They are no schema defaults: one that is written asks for Home Screen files. */
const screen = Object.freeze({ orientations: 'both', fullscreen: 'optional' } as const)
// Games may leave the screen settings out. A loaded game always has both values.
/** Lists a game's resources and configuration. */
export type Manifest = z.input<typeof manifestSchema>
/** Represents the manifest after loading and resolution. */
export type LoadedManifest = CheckedManifest & Required<Pick<CheckedManifest, keyof typeof screen>>
export const loadedManifest = (manifest: CheckedManifest): LoadedManifest => ({ ...screen, ...manifest })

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
  explain(issue, old) {
    const { path } = issue
    if (issue.code === 'unrecognized_keys' && path[0] === 'overrides')
      return issue.keys.map((name) => {
        const close = closeName(name, replaceable)
        return {
          path: [...path, name],
          message: `A tag cannot replace "${name}".`,
          fix: close ? `Did you mean "${close}"?` : `Take it out. A tag can replace ${replaceable.join(', ')}.`,
        }
      })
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
