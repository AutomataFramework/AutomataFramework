import { closestNames } from '../kinds/close-names.ts'
import { contentKey } from '../edits/key.ts'
import { isNotes, messageNotes } from '../words/message-notes.ts'
import { valueAt } from '../edits/place.ts'
import type { AtomicOp, ContentFiles, Sha256 } from '../edits/types.ts'
import type { ContentPath } from '../fields/field.ts'
import { newUid, type ResourceUID } from '../fields/uid.ts'
import { envelopeSchema } from '../kinds/manifest.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import { fail, ok, type Result } from '../lib/result.ts'
import { fileKind, isReferenceTarget, rows, type ReferenceGraph, type ReferenceNode } from '../references/graph.ts'

export type Assets = ReadonlyMap<string, { readonly bytes: number; readonly sha256?: Sha256 }>
/** Maps resource UIDs to files and records duplicate assignments. */
export type UidIndex = {
  readonly files: ReadonlyMap<ResourceUID, string>
  readonly twice: readonly { readonly uid: ResourceUID; readonly files: readonly string[] }[]
}
const manifest = 'automata.json'
const uidOf = (files: ContentFiles, key: string) => valueAt(files.get(key), ['uid']) as ResourceUID | undefined
const ordered = (files: ContentFiles) =>
  [...files.keys()]
    .toSorted()
    .filter((key) => !key.startsWith('built/') && fileKind(key, files.get(key)!) !== 'messages')

/**
 * Builds a UID index from project content.
 * @param files - Files to index.
 */
export function uidIndex(files: ContentFiles): UidIndex {
  const keys = new Map<ResourceUID, string[]>()
  for (const key of ordered(files)) {
    const uid = uidOf(files, key)
    if (typeof uid !== 'string') continue
    const group = keys.get(uid) ?? []
    group.push(key)
    keys.set(uid, group)
  }
  return {
    files: new Map([...keys].map(([uid, group]) => [uid, group[0]!])),
    twice: [...keys].flatMap(([uid, group]) => (group.length > 1 ? [{ uid, files: group }] : [])),
  }
}

type Plan = Result<readonly AtomicOp[], ContentProblem>
function refused(file: string, message: string): Plan {
  return fail([
    {
      file,
      path: ['id'],
      message,
      fix: 'Use a free id with lowercase letters, numbers and dashes, starting with a letter.',
    },
  ])
}
function put(files: ContentFiles, ops: AtomicOp[], file: string, path: ContentPath, to: string | number) {
  const from = valueAt(files.get(file), path)
  if (from !== to) ops.push({ op: 'set', file, path, ...(from !== undefined && { from }), to })
}

function references(
  files: ContentFiles,
  graph: ReferenceGraph,
  ops: AtomicOp[],
  node: ReferenceNode,
  from: string,
  to: string,
) {
  const { kind } = node
  for (const edge of graph.edges) {
    if (!isReferenceTarget(node, edge.path) || edge.within || edge.kind !== kind || edge.id !== from) continue
    if (edge.reserved?.includes(to)) return refused(edge.file, 'A local definition already uses "' + to + '".')
    const old = valueAt(files.get(edge.file), edge.path)
    if (old === from) put(files, ops, edge.file, edge.path, to)
    else if (kind === 'model3D' && typeof old === 'string' && old.startsWith(from + '/'))
      put(files, ops, edge.file, edge.path, to + old.slice(from.length))
    else if (kind === 'image' && from === old + '-normal' && to.endsWith('-normal'))
      put(files, ops, edge.file, edge.path, to.slice(0, -'-normal'.length))
    else return refused(edge.file, 'Cannot update the reference to "' + from + '" at this path.')
  }
}

export const settingsKey = (id: string) => 'content/assets/' + id + '.meta.json'

function keyAfter({ file, fixedPath }: ReferenceNode, from: string, to: string) {
  if (fixedPath || file === manifest) return file
  if (file === settingsKey(from)) return settingsKey(to)
  if (file === 'extensions/' + from + '/extension.json') return 'extensions/' + to + '/extension.json'
  const folder = file.slice(0, file.lastIndexOf('/') + 1)
  return file === folder + from + '.json' ? folder + to + '.json' : file
}

function move(files: ContentFiles, ops: AtomicOp[], file: string, key: string, index?: number) {
  if (index !== undefined) put(files, ops, manifest, ['content', index, 'path'], key)
  if (file !== key) ops.push({ op: 'renameFile', file, to: key })
}

const valid = (id: string) => envelopeSchema.shape.id.safeParse(id).success
const folded = (key: string) => key.normalize('NFC').toLowerCase()
function reservedKeys(files: ContentFiles) {
  return new Set([...files.keys(), ...rows(files).map(({ row }) => row.path)].map(folded))
}

/**
 * Plans a rename and updates affected references.
 * @param files - Current project files.
 * @param graph - Links between resources.
 * @param kind - Resource kind.
 * @param from - Existing ID.
 * @param to - Replacement ID.
 */
export function renameOps(files: ContentFiles, graph: ReferenceGraph, kind: string, from: string, to: string): Plan {
  const matches = graph.nodes.filter((node) => node.kind === kind && node.id === from)
  const candidates = matches.length === 1 ? matches : matches.filter((match) => isReferenceTarget(match))
  const node = candidates[0]
  if (!node || candidates.length !== 1) return refused(manifest, `Expected one ${kind} named "${from}".`)
  const { file, path } = node
  if (valueAt(files.get(file), path) !== from) return refused(file, 'The id has changed. Read the project again.')
  if (!valid(to)) return refused(file, `"${to}" is not a valid id.`)
  const listed = rows(files)
  if (graph.nodes.some((other) => other.id === to) || listed.some(({ row }) => row.id === to))
    return refused(file, `The id "${to}" is taken.`)
  const key = keyAfter(node, from, to)
  if (key !== file && reservedKeys(files).has(folded(key))) return refused(file, `${key} is taken.`)
  const ops: AtomicOp[] = []
  const problem = references(files, graph, ops, node, from, to)
  if (problem) return problem
  put(files, ops, file, path, to)
  if (file === manifest && path[0] === 'assets' && files.has(settingsKey(from))) {
    const settings = settingsKey(from)
    if (reservedKeys(files).has(folded(settingsKey(to)))) return refused(settings, settingsKey(to) + ' is taken.')
    if (valueAt(files.get(settings), ['id']) !== from || valueAt(files.get(settings), ['kind']) !== 'assetSettings')
      return refused(settings, 'The settings do not match "' + from + '".')
    put(files, ops, settings, ['id'], to)
    move(files, ops, settings, settingsKey(to))
  }
  const entry = listed.find(({ row }) => row.path === file && row.kind === kind && row.id === from)
  if (entry) put(files, ops, manifest, ['content', entry.index, 'id'], to)
  move(files, ops, file, key, entry?.index)
  return ok(ops)
}

function identities(files: ContentFiles, graph: ReferenceGraph) {
  const listed = rows(files)
  const assets = rows(files, 'assets')
  const index = uidIndex(files)
  const taken = new Set(index.files.keys())
  const ids = new Set(graph.nodes.map((node) => node.id))
  for (const { row } of [...listed, ...assets]) {
    ids.add(row.id)
    if (row.uid) taken.add(row.uid as ResourceUID)
  }
  function allocate(kind: string, id: string) {
    const uid = newUid(taken, kind, id)
    taken.add(uid)
    return uid
  }
  const nodes = new Map(graph.nodes.filter((node) => node.path.length === 1).map((node) => [node.file, node]))
  const expectedUids = new Map(listed.map(({ row }) => [row.path, row.uid]))
  for (const { row } of assets) {
    const key = settingsKey(row.id)
    const settings = nodes.get(key)
    if (settings?.kind === 'assetSettings' && settings.id === row.id) expectedUids.set(key, row.uid)
  }
  const copies = new Map<string, ReferenceNode>()
  for (const group of index.twice) {
    // A hand-edited uid can coincide with another file's uid. Its own row restores it.
    const candidates = group.files.filter((file) => {
      const expected = expectedUids.get(file)
      return !expected || expected === group.uid
    })
    if (candidates.length < 2) continue
    const named = candidates.find((file) => expectedUids.has(file))
    const first = nodes.get(named ?? candidates[0]!)
    if (first) for (const file of candidates) if (file !== first.file) copies.set(file, first)
  }
  return { listed, assets, ids, nodes, copies, index, allocate }
}

/**
 * Row positions, not id selectors, also address rows with identical ids from a merge.
 * @param files - Project files to repair.
 * @param graph - Resource links.
 * @param inventory - Available asset inventory.
 * @param problems - Problems to address.
 */
export function repairOps(
  files: ContentFiles,
  graph: ReferenceGraph,
  inventory?: Assets,
  problems: readonly ContentProblem[] = [],
): Plan {
  const { listed, assets, ids, nodes, copies, index, allocate } = identities(files, graph)
  const ops: AtomicOp[] = []
  for (const { file, path, replacement } of problems)
    if (replacement !== undefined) put(files, ops, file, path, replacement)
  const moves: AtomicOp[] = []
  const reserved = reservedKeys(files)
  for (const file of ordered(files)) {
    const node = nodes.get(file)
    if (!node) continue
    const { kind, id } = node
    if (
      kind === 'messageNotes' &&
      (!isNotes(file, files.get(file)) || valueAt(files.get(file), ['format']) !== messageNotes.format)
    )
      continue
    const uid = uidOf(files, file)
    if (kind === 'assetSettings' && file === settingsKey(id) && assets.some(({ row }) => row.id === id)) continue
    const direct = listed.find(({ row }) => row.path === file)
    const owner =
      direct ??
      listed.find(
        ({ row }) => uid && row.uid === uid && !files.has(row.path) && !index.twice.some((group) => group.uid === uid),
      )
    if (owner && owner.row.kind !== kind) continue
    const first = copies.get(file)
    const expected = owner?.row.uid
    const copied = first && (!expected || expected === uid)
    const next = copied ? allocate(kind, id) : (expected ?? uid ?? allocate(kind, id))
    put(files, ops, file, ['uid'], next)
    if (owner) put(files, ops, manifest, ['content', owner.index, 'uid'], next)
    let name = id
    let key = file
    if (copied && first.id === id) {
      let suffix = 2
      do {
        name = id + '-' + suffix++
        key = kind === 'assetSettings' ? settingsKey(name) : keyAfter(node, id, name)
      } while (ids.has(name) || (key !== file && reserved.has(folded(key))))
      ids.add(name)
      put(files, ops, file, node.path, name)
    } else if (owner && owner.row.id !== id) {
      const old = owner.row.id
      if (
        !uid ||
        expected !== uid ||
        !valid(id) ||
        graph.nodes.some((other) => other.file !== file && other.id === id) ||
        listed.some(({ row, index: position }) => position !== owner.index && row.id === id)
      )
        return refused(file, `Cannot safely rename "${old}" to "${id}".`)
      if (!copied) {
        const problem = references(files, graph, ops, node, old, id)
        if (problem) return problem
      }
      key = keyAfter(node, old, id)
    }
    if (key !== file && reserved.has(folded(key))) return refused(file, `${key} is taken.`)
    reserved.add(folded(key))
    if (owner) put(files, ops, manifest, ['content', owner.index, 'id'], name)
    move(files, moves, file, key, owner?.index)
  }
  for (const { row, index: position } of assets) {
    if (inventory) {
      const problem = repairAsset(files, ops, row, position, inventory)
      if (problem) return fail([problem])
    }
    const key = settingsKey(row.id)
    const settings = nodes.get(key)
    const paired = settings?.kind === 'assetSettings' && settings.id === row.id
    const uid = row.uid ?? ((paired && uidOf(files, key)) || allocate(row.kind, row.id))
    put(files, ops, manifest, ['assets', position, 'uid'], uid)
    if (paired) put(files, ops, key, ['uid'], uid)
  }
  return ok([...ops, ...moves])
}

function repairAsset(
  files: ContentFiles,
  ops: AtomicOp[],
  row: ReturnType<typeof rows>[number]['row'],
  position: number,
  inventory: Assets,
) {
  const target = assetTarget(row, inventory)
  if (!target) return row.sha256 ? missingAsset(row.path, position, inventory) : undefined
  put(files, ops, manifest, ['assets', position, 'path'], target)
  const file = inventory.get(target)!
  if (file.sha256) {
    put(files, ops, manifest, ['assets', position, 'sha256'], file.sha256)
    put(files, ops, manifest, ['assets', position, 'bytes'], file.bytes)
  }
  return undefined
}

export function assetTarget(row: { path: string; sha256?: string }, assets: Assets) {
  if (assets.has(row.path)) return row.path
  if (!row.sha256) return undefined
  const matches = [...assets].filter(([path, file]) => file.sha256 === row.sha256 && contentKey(path).ok)
  return matches.length === 1 ? matches[0]![0] : undefined
}

export function missingAsset(path: string, index: number, assets: Assets): ContentProblem {
  return {
    file: manifest,
    path: ['assets', index, 'path'],
    message: 'asset-missing: ' + path + ' is not there.' + closestNames(path, [...assets.keys()].toSorted()),
    fix: 'Restore the asset or correct its path.',
  }
}
