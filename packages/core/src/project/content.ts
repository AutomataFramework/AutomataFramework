import type { ContentKind, ProjectView } from '../kinds/kind.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import { envelopeSchema } from '../kinds/manifest.ts'
import { canonicalize } from '../content/canonical.ts'
import { newUid, type ResourceUID } from '../fields/uid.ts'
import { isObject, type Json } from '../lib/json.ts'
import { uidIndex } from './repair.ts'
import { rows, isReferenceTarget } from '../references/graph.ts'
import { contentKey } from '../edits/key.ts'
import type { AtomicOp } from '../edits/types.ts'
import { isNotesFile } from '../words/message-notes.ts'
import { creationProblems } from './creation-problems.ts'

type Plan = { ops: readonly AtomicOp[] } | { problems: readonly ContentProblem[] }
const manifest = 'automata.json'
// These files live beside public/ and are discovered by path, outside the game's content list.
const isLocalKind = (name: string) => name === 'messageNotes' || name === 'testState'
const refuse = (message: string, fix: string): Plan => ({
  problems: [{ file: manifest, path: ['content'], message, fix }],
})

function refusal(project: ProjectView, name: string, id: string) {
  if (name === 'manifest') return refuse('The manifest lists the content files.', 'Use automata edit on automata.json.')
  if (name === 'messages') return refuse('Messages belong to a language.', 'Edit languages in automata.json.')
  const value = project.file(manifest)
  if (!isObject(value) || !Array.isArray(value.content))
    return refuse('Cannot read the content list.', 'Check automata.json.')
  if (!envelopeSchema.shape.id.safeParse(id).success)
    return refuse(
      'Invalid id "' + id + '".',
      'Start with a lowercase letter and use lowercase letters, digits and dashes.',
    )
}

/**
 * Plans edits to create a content resource.
 * @param project - Current project view.
 * @param kind - Definition for the new resource.
 * @param id - New resource ID.
 * @param values - Initial content fields.
 */
export function createContentOps(project: ProjectView, kind: ContentKind, id: string, values: Json = {}): Plan {
  const { name, format } = kind
  const refused = refusal(project, name, id)
  if (refused) return refused
  const file = kind.path.endsWith('.json') ? kind.path.replace('{id}', id) : kind.path + '/' + id + '.json'
  if (name === 'messageNotes' && !isNotesFile(file))
    return refuse('Translator notes belong in messages/notes.json.', 'Use the id "notes".')
  const key = contentKey(file)
  if (!key.ok) return { problems: key.problems }
  const listed = rows(project.files)
  const matches = (path: string) => path.toLowerCase() === file.toLowerCase()
  if (
    listed.some(({ row }) => row.id === id || matches(row.path)) ||
    [...project.files.keys()].some(matches) ||
    project.graph.nodes.some((node) => node.id === id && node.file !== manifest)
  )
    return refuse('The id "' + id + '" or path "' + file + '" is taken.', 'Choose a free id or edit the existing file.')
  if (!isObject(values)) return refuse('Expected an object for values.', 'Pass --values with a JSON object.')
  const taken = new Set(uidIndex(project.files).files.keys())
  for (const { row } of [...listed, ...rows(project.files, 'assets')]) if (row.uid) taken.add(row.uid as ResourceUID)
  const uid = newUid(taken, name, id)
  const input = { ...values, format, id, uid, kind: name }
  const parsed = kind.schema.safeParse(input)
  if (!parsed.success) return { problems: creationProblems(kind, file, id, values, parsed.error.issues) }
  const value = canonicalize(kind, parsed.data)
  const ops: AtomicOp[] = [{ op: 'createFile', file, value }]
  if (!isLocalKind(name)) {
    const after = listed.at(-1)?.row.id ?? null
    ops.push({ op: 'insert', file: manifest, path: ['content'], after, value: { id, uid, kind: name, path: file } })
  }
  return { ops }
}

/**
 * Plans edits to remove a content resource.
 * @param project - Current project view.
 * @param kind - Definition of the resource.
 * @param id - ID to remove.
 */
export function deleteContentOps(project: ProjectView, kind: ContentKind, id: string): Plan {
  const refused = refusal(project, kind.name, id)
  if (refused) return refused
  const listed = rows(project.files)
  const entry = listed.find(({ row }) => row.kind === kind.name && row.id === id)
  const file = entry?.row.path ?? (isLocalKind(kind.name) ? kind.path.replace('{id}', id) : undefined)
  const value = file && project.file(file)
  if (!file || !isObject(value) || value.kind !== kind.name || value.id !== id)
    return refuse(
      'No matching ' + kind.name + ' file named "' + id + '".',
      isLocalKind(kind.name) ? 'Check the file at ' + file + '.' : 'Check its id and path in automata.json.',
    )
  const node = project.graph.nodes.find((candidate) => candidate.file === file)
  const problems = project.graph.edges
    .filter(
      (edge) =>
        edge.file !== file &&
        (edge.within
          ? edge.within.kind === kind.name && edge.within.id === id
          : edge.kind === kind.name && edge.id === id && node && isReferenceTarget(node, edge.path)),
    )
    .map(({ file: source, path }) => ({
      file: source,
      path,
      message: path.join('.') + ' refers to "' + id + '".',
      fix: 'Use automata edit to remove the reference or automata rename to move the id.',
    }))
  if (problems.length) return { problems }
  const ops: AtomicOp[] = [{ op: 'deleteFile', file, value }]
  if (entry) {
    const after = listed[entry.index - 1]?.row.id ?? null
    ops.push({ op: 'remove', file: manifest, path: ['content', { id }], value: entry.row, after })
  }
  return { ops }
}
