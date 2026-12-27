import type { ZodType } from 'zod'
import { namedLook } from '../content/canonical-files.ts'
import { type Registration, registrationOf, schemaFromJson } from '../content-set/registry.ts'
import { readContent } from '../content-set/read.ts'
import type { ContentKind } from '../kinds/kind.ts'
import { envelopeSchema, manifestKind } from '../kinds/manifest.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import { type Shape, placedProblems } from '../kinds/say.ts'
import { type Json, isObject } from '../lib/json.ts'
import { isNotes, isNotesFile, messageNotes } from '../words/message-notes.ts'
import { messagesKind } from '../words/messages.ts'

/** The kinds that a project's files can have, by name. */
export type ProjectKinds = ReadonlyMap<string, ContentKind>

const text = Object.freeze({ type: 'string' })
/** A game's own schema leaves out the lines that every file starts with. An edit checks a whole file, so they go in. */
const wholeFile = (shape: Shape): ZodType =>
  schemaFromJson({
    ...shape,
    properties: { ...shape.properties, format: { type: 'integer' }, id: text, uid: text, kind: text },
  })

/**
 * The kinds that `applyTransaction` checks with. `kinds` holds those of the framework and its packages, and some of
 * them are only a schema. `own` holds the JSON Schema of each of the game's own kinds.
 * @param kinds - Registered schemas and kinds.
 * @param own - Additional project definitions.
 */
export function projectKinds(
  kinds: Readonly<Record<string, ContentKind | ZodType | Registration>>,
  own: Readonly<Record<string, object>> = {},
): ProjectKinds {
  const all = new Map<string, ContentKind>()
  function add(name: string, source: ContentKind | ZodType | Registration): void {
    const known = 'safeParse' in source ? { check: source, own: false, shape: undefined } : source
    all.set(name, registrationOf(name, known).resolve(1, 'content/{id}.json'))
  }
  for (const [name, source] of Object.entries(kinds))
    add(name, 'resolve' in source && source.own && source.shape ? wholeFile(source.shape) : source)
  for (const [name, shape] of Object.entries(own)) add(name, wholeFile(shape))
  return all
}

/**
 * What a file is. The place of the manifest, of the words of a language and of the notes for translators says it.
 * @param file - Content file path.
 * @param value - Parsed file data.
 * @param kinds - Project content definitions.
 */
export function kindOf(file: string, value: Json, kinds: ProjectKinds): ContentKind | undefined {
  if (file === 'automata.json') return manifestKind
  if (isNotesFile(file)) return messageNotes
  if (file.startsWith('messages/')) return messagesKind
  return isObject(value) && typeof value.kind === 'string' ? kinds.get(value.kind) : undefined
}

/** The kinds that a place says. Their own schema checks every line that they have, and no other. */
export const isPlaced = (kind: ContentKind): boolean =>
  [
    'manifest',
    'audioBusLayout',
    'export',
    'assetSettings',
    'messages',
    'messageNotes',
    'extension',
    'testState',
  ].includes(kind.name)

/** What is wrong with a changed file. It must be in the newest format, because edits are made to that one. */
export function problemsIn(file: string, value: Json, kind: ContentKind | undefined): ContentProblem[] {
  if (!kind) {
    const name = isObject(value) ? value.kind : undefined
    const message = typeof name === 'string' ? `No kind "${name}" is known.` : `${file} does not say its kind.`
    return [{ file, path: ['kind'], message, fix: 'Use a kind of the framework, or list your own in automata.json.' }]
  }
  const { name, schema } = kind
  const where = { file, kind: name, value, shape: undefined }
  const lines = isPlaced(kind) ? undefined : envelopeSchema.safeParse(value).error
  if (lines) return placedProblems(lines.issues, where)
  const looked = kind === manifestKind ? namedLook(value) : value
  const { error } = schema.safeParse(looked, { reportInput: true })
  if (!error && name === messageNotes.name && !isNotes(file, value))
    return [
      {
        file,
        path: ['id'],
        message: 'The id does not say where the notes are.',
        fix: 'Use "notes" for messages/notes.json or "<area>/notes" for messages/<area>/notes.json.',
      },
    ]
  if (!error) return []
  if (readContent(kind, looked, { file }).ok)
    return [
      {
        file,
        path: ['format'],
        message: `${file} is in an older format.`,
        fix: 'Run `automata check --write` first.',
      },
    ]
  return placedProblems(error.issues, { ...where, explain: (issue) => kind.explain?.(issue, value) })
}
