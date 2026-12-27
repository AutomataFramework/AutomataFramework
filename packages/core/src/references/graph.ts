import { closeName } from '../kinds/close-names.ts'
import { isNotesFile } from '../words/message-notes.ts'
import type { ZodType } from 'zod'
import { fieldOf, type ContentPath } from '../fields/field.ts'
import { definitionOf, selectedSchema } from '../fields/inside.ts'
import { valueAt } from '../edits/place.ts'
import type { ContentFiles } from '../edits/types.ts'
import type { ContentKind, ProjectView, Reference } from '../kinds/kind.ts'
import type { ReferenceNode, ReferenceGraph, CodeMention } from '../fields/references.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import { isObject, type Json } from '../lib/json.ts'

export type { ReferenceNode, ReferenceEdge, CodeMention, ReferenceGraph } from '../fields/references.ts'
type Row = { id: string; kind: string; path: string; uid?: string; sha256?: string; bytes?: number }
export function rows(files: ContentFiles, list: 'content' | 'assets' = 'content') {
  const manifest = files.get('automata.json')
  const all = isObject(manifest) ? manifest[list] : undefined
  return (Array.isArray(all) ? all : []).flatMap((row, index): { row: Row; index: number }[] =>
    row && typeof row.kind === 'string' && typeof row.id === 'string' && typeof row.path === 'string'
      ? [{ row, index }]
      : [],
  )
}

function fields(schema: ZodType | null | undefined, value: Json, path: ContentPath, inherited?: string): Reference[] {
  if (!schema) return []
  const selected = selectedSchema(schema, value)
  const kind =
    fieldOf(schema)?.reference ?? (schema !== selected ? fieldOf(selected)?.reference : undefined) ?? inherited
  if (typeof value === 'string' && kind) return [{ kind, id: kind === 'model3D' ? value.split('/')[0]! : value, path }]
  if (!value || typeof value !== 'object') return []
  const inside = definitionOf(selected)
  if (Array.isArray(value))
    return value.flatMap((item, index) =>
      fields(inside.items?.[index] ?? inside.rest ?? inside.element, item, [...path, index], kind),
    )
  const { shape = {}, catchall, valueType } = inside
  return Object.entries(value).flatMap(([key, item]) =>
    fields(Object.hasOwn(shape, key) ? shape[key] : (catchall ?? valueType), item, [...path, key], kind),
  )
}

export function fileKind(file: string, value: Json): string | undefined {
  if (file === 'automata.json') return 'manifest'
  if (file.startsWith('messages/') && !isNotesFile(file)) return 'messages'
  if (isObject(value) && typeof value.kind === 'string' && typeof value.id === 'string') return value.kind
  return undefined
}

function mentions(sourceFiles: ReadonlyMap<string, string> | undefined, ids: Set<string>): CodeMention[] {
  const code: CodeMention[] = []
  if (!sourceFiles) return code
  for (const file of [...sourceFiles.keys()].toSorted()) {
    const text = sourceFiles.get(file)!
    for (const [index, line] of text.split('\n').entries()) {
      const names = new Set(Array.from(line.matchAll(/(['"`])([a-z][a-z0-9-]*)\1/g), (match) => match[2]!))
      for (const id of names) if (ids.has(id)) code.push({ file, line: index + 1, id })
    }
  }
  return code
}

/** Keep every discovered file for repairs. Only the manifest and the files it lists can satisfy game references. */
function targetNodes(files: ContentFiles, nodes: readonly ReferenceNode[]) {
  if (!files.has('automata.json')) return nodes
  const listed = new Map(rows(files).map(({ row }) => [row.path, row]))
  return nodes.filter(({ file, kind, id }) => {
    if (file === 'automata.json') return true
    const row = listed.get(file)
    return row?.kind === kind && row.id === id
  })
}

export function soundDefinitionPath(path?: ContentPath) {
  return path?.[0] === 'source' || (path?.[0] === 'transitions' && path.at(-1) === 'stinger')
}

// A sound file can share its id with a recording. Only the manifest asset supplies the recording.
export function isReferenceTarget(node: ReferenceNode, path?: ContentPath) {
  return node.kind !== 'sound' || (soundDefinitionPath(path) ? node.path[0] !== 'assets' : node.path[0] === 'assets')
}

/**
 * Builds a graph of references across content and code.
 * @param files - Project files to scan.
 * @param kinds - Available content definitions.
 * @param sourceFiles - Source files to scan for mentions.
 */
export function referenceGraph(
  files: ContentFiles,
  kinds: ReadonlyMap<string, ContentKind>,
  sourceFiles?: ReadonlyMap<string, string>,
): ReferenceGraph {
  const nodes: ReferenceNode[] = []
  const links: ReferenceNode[] = []
  for (const file of [...files.keys()].toSorted()) {
    const value = files.get(file)!
    const kind = fileKind(file, value)
    if (!kind) continue
    const definition = kinds.get(kind)
    if (isObject(value) && typeof value.id === 'string' && kind !== 'messages') {
      const fixed = definition && definition.path.endsWith('.json') && !definition.path.includes('{id}')
      nodes.push({ kind, id: value.id, file, path: ['id'], ...(fixed && { fixedPath: true }) })
    }
    if (!definition) continue
    const refs = fields(definition.schema, value, [])
    if (definition.moreReferences) {
      const parsed = definition.schema.safeParse(value)
      if (parsed.success) refs.push(...definition.moreReferences(parsed.data))
    }
    for (const ref of refs) links.push({ ...ref, file })
  }
  for (const {
    row: { kind, id },
    index,
  } of rows(files, 'assets'))
    nodes.push({ kind, id, file: 'automata.json', path: ['assets', index, 'id'] })
  const listed = targetNodes(files, nodes)
  const targets = new Map(
    listed.filter((node) => isReferenceTarget(node)).map((node) => [node.kind + '/' + node.id, node.file]),
  )
  const edges = links.map((link) => {
    const { kind, id, within, alternativeKind } = link
    if (kind === 'sound' && soundDefinitionPath(link.path))
      return Object.assign(link, {
        found: listed.some((node) => node.kind === kind && node.id === id && isReferenceTarget(node, link.path)),
      })
    if (alternativeKind && !targets.has(kind + '/' + id) && targets.has(alternativeKind + '/' + id))
      return Object.assign(link, { kind: alternativeKind, found: true })
    if (!within) return Object.assign(link, { found: targets.has(kind + '/' + id) })
    const file = targets.get(within.kind + '/' + within.id)
    const found = !!file && valueAt(files.get(file), [within.list, { id }]) !== undefined
    return Object.assign(link, { found })
  })
  const ids = new Set([...nodes.map((node) => node.id), ...rows(files).map(({ row }) => row.id)])
  return { format: 1, nodes, edges, code: mentions(sourceFiles, ids) }
}

/**
 * Combines files and their reference graph for project queries.
 * @param files - Project file collection.
 * @param graph - Links between resources.
 */
export function viewOf(files: ContentFiles, graph: ReferenceGraph): ProjectView {
  const targets = targetNodes(files, graph.nodes)
  return {
    files,
    graph,
    file: (path) => files.get(path),
    find: (kind, id) => targets.find((node) => node.kind === kind && node.id === id)?.file,
  }
}

/** Used at load, on a live change and by the project checker. */
export function referenceProblems(graph: ReferenceGraph, files: ContentFiles): ContentProblem[] {
  const listed = targetNodes(files, graph.nodes)
  const targets = new Set(listed.map((node) => node.kind + '/' + node.id))
  return graph.edges
    .filter(({ found, within }) => !found && (!within || targets.has(within.kind + '/' + within.id)))
    .map(({ file, path, kind, id, within, alternativeKind }) => {
      if (alternativeKind) {
        const choices = listed.filter((node) => node.kind === kind || node.kind === alternativeKind)
        const near = closeName(
          id,
          choices.map((node) => node.id),
        )
        return {
          file,
          path,
          message: `No ${kind} or ${alternativeKind} named "${id}" is listed.`,
          fix: near ? `Did you mean "${near}"?` : `List a ${kind} or ${alternativeKind} with that id.`,
        }
      }
      if (within)
        return {
          file,
          path,
          message: '"' + within.id + '" has no ' + kind + ' named "' + id + '".',
          fix: 'Choose a ' + kind + ' listed in "' + within.id + '".',
        }
      const field = path.at(-1)
      const owner = path.length > 1 ? valueAt(files.get(file), [...path.slice(0, -1), 'id']) : undefined
      const asset =
        ['model3D', 'image', 'sound', 'font'].includes(kind) && !(kind === 'sound' && soundDefinitionPath(path))
      const where = (asset || kind === 'prefab3D') && typeof owner === 'string' ? ' on "' + owner + '"' : ''
      const target = asset ? kind + ' asset' : kind + ' file'
      return {
        file,
        path,
        message: `No ${target} named "${id}" is listed.`,
        fix: `Set "${typeof field === 'object' ? field.id : field}"${where} to the id of a listed ${target}.`,
      }
    })
}
