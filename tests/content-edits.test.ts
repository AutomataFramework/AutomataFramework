// Spec A, section 4.4: the nine laws of edits, over generated files of every kind.
import { expect, test } from 'bun:test'
import {
  type AtomicOp,
  type ContentFiles,
  type Json,
  type Transaction,
  applyOp,
  applyTransaction,
  canonicalize,
  commitTransaction,
  contentValue,
  diffFiles,
  invertOp,
  invertTransaction,
  projectKinds,
  rebase,
  firstUid,
  checkProject,
  referenceGraph,
  renameOps,
  shaderKind,
} from '@automataframework/core'
import { soundDefinitionPath } from '../packages/core/src/references/graph.ts'
import { type Dice, forAll } from '../packages/core/tests/lib/property.ts'
import { filesOf, kindOf } from './lib/content-files.ts'
import { contentKinds } from './lib/content-kinds.ts'

const kinds = projectKinds({ ...contentKinds, shader: shaderKind(['studio/ink']) })
/** The kinds whose files are known by their place. */
const places: Record<string, string> = {
  manifest: 'automata.json',
  audioBusLayout: 'config/audio.json',
  export: kinds.get('export')!.path,
  extension: kinds.get('extension')!.path,
  assetSettings: kinds.get('assetSettings')!.path,
  messages: 'messages/en.json',
  messageNotes: 'messages/notes.json',
  testState: kinds.get('testState')!.path,
}
const keyOf = (name: string, id = name) => places[name]?.replace('{id}', id) ?? `content/${id}.json`
const transaction = (id: string, ops: readonly AtomicOp[]): Transaction => ({
  id,
  base: 0,
  author: 'a',
  label: id,
  ops,
})

const isItems = (value: readonly Json[]) =>
  value.every((item) => typeof (item as { id?: Json } | null)?.id === 'string')

/** Changes one thing somewhere in a value: a number, a text, a key, or an item of a list. */
function changed(value: Json, dice: Dice): Json {
  if (typeof value === 'number') return dice.pick([value + 1, value / 2, 0, 1])
  if (typeof value === 'boolean') return !value
  if (typeof value === 'string') return dice.pick([value + 'a', 'e\u0301', 'other'])
  if (value === null) return 1
  if (Array.isArray(value)) {
    if (value.length === 0) return dice.pick([[1], [{ id: 'new' }], ['a']])
    const at = dice.int(value.length)
    const other = dice.int(value.length)
    if (isItems(value)) {
      const copy = { ...(value[at] as object), id: `new-${dice.int(1000)}` } as Json
      return dice.pick([
        () => value.toSpliced(at, 1),
        () => value.toSpliced(other, 0, copy),
        () => value.toSpliced(at, 1).toSpliced(other, 0, value[at]!),
        () => value.with(at, changed(value[at]!, dice)),
      ])()
    }
    return dice.int(4) ? value.with(at, changed(value[at]!, dice)) : value.toSpliced(at, 1)
  }
  const entries = Object.entries(value).filter(([key]) => !['format', 'id', 'uid', 'kind'].includes(key))
  if (entries.length === 0) return { ...value, added: 1 }
  const [key, inner] = dice.pick(entries)
  const { [key]: _gone, ...rest } = value as Record<string, Json>
  return dice.int(6) ? { ...value, [key]: changed(inner as Json, dice) } : rest
}

/** Pairs of valid files of one kind in their one form: real files, and copies with a few changes. */
function pairsOf(name: string, dice: Dice): { before: Json; after: Json } {
  const own = kindOf(name)
  const canonical = values.get(name)!
  const before = dice.pick(canonical)
  let after = dice.int(5) ? before : dice.pick(canonical)
  for (let count = 0; count < 12; count += 1) {
    // Reading fills the defaults in, so a change can also reach a field that the file leaves out.
    const next = canonicalize(own, changed(JSON.parse(JSON.stringify(own.schema.parse(after))), dice))
    if (own.schema.safeParse(next).success) after = next
  }
  return { before, after }
}
const values = new Map(
  Object.keys(contentKinds).map((name) => {
    const own = kindOf(name)
    return [name, filesOf(name).map((file) => canonicalize(own, contentValue(own, file)))]
  }),
)

const filesWith = (file: string, value: Json): ContentFiles =>
  new Map<string, Json>([
    [file, value],
    ['messages/other.json', { play: 'Play' }],
  ])
function applied(files: ContentFiles, op: AtomicOp) {
  const result = applyOp(files, op)
  if (!result.ok) throw Error(JSON.stringify([op, result.conflicts]))
  return result
}
function committed(files: ContentFiles, ops: readonly AtomicOp[], id = 'one') {
  const result = applyTransaction(files, transaction(id, ops), kinds)
  if (!result.ok) throw Error(JSON.stringify(result.conflicts))
  return result
}

const cases = 25
test.each(Object.keys(contentKinds))('the laws of edits hold for %s files', (name) => {
  const file = keyOf(name)
  const own = kindOf(name)
  let edits = 0
  forAll((dice) => {
    const { before, after } = pairsOf(name, dice)
    const files = filesWith(file, before)
    const copy = structuredClone(files)
    const ops: AtomicOp[] = [
      ...diffFiles(files, filesWith(file, after)),
      { op: 'renameFile', file: 'messages/other.json', to: 'messages/moved.json' },
      { op: 'createFile', file: 'messages/new.json', value: { stop: 'Stop' } },
      { op: 'deleteFile', file: 'messages/moved.json', value: { play: 'Play' } },
    ]
    edits += ops.length - 3

    // Laws 1, 2 and 6: each op and its inverse, one after another. The input stays as it was.
    let state = files
    for (const op of ops) {
      const next = applied(state, op)
      expect(next.ops).toEqual([op])
      expect(applied(next.files, invertOp(op)).files).toEqual(state)
      expect(invertOp(invertOp(op))).toEqual(op)
      state = next.files
    }
    expect(files).toEqual(copy)

    // Law 4: the difference leads from one to the other.
    expect(committed(files, diffFiles(files, filesWith(file, after))).files).toEqual(filesWith(file, after))

    // Law 3: one op that cannot be done takes the others with it.
    const bad: AtomicOp = { op: 'deleteFile', file: 'content/not-there.json', value: 1 }
    const refused = applyTransaction(files, transaction('bad', [...ops, bad]), kinds)
    expect(refused).toMatchObject({ ok: false, conflicts: [{ index: ops.length, reason: 'missing-file' }] })
    expect(files).toEqual(copy)

    // Law 7: the inverse of what was stored gives the first files.
    const done = committed(files, ops)
    const undo = invertTransaction(transaction('one', done.ops), 'two', 1)
    expect(committed(done.files, undo.ops).files).toEqual(files)

    // Law 5: the log knows the id.
    const first = commitTransaction({ files, history: [] }, transaction('one', ops), kinds, 'now')
    if (!first.ok) throw Error('refused')
    const again = commitTransaction(first.log, transaction('one', ops), kinds, 'later')
    expect(again).toEqual({ ok: true, log: first.log })

    // Law 8: the one form of the one form is itself.
    expect(JSON.stringify(canonicalize(own, after))).toBe(JSON.stringify(after))

    // Law 9: with nothing new from others, local work stays as it is.
    expect(rebase([transaction('one', ops)], [], files)).toEqual({ rebased: [transaction('one', ops)], conflicts: [] })
  }, cases)
  expect(edits).toBeGreaterThan(0)
})

test.each(Object.keys(contentKinds))('a rebase of %s files needs the files from after the remote work', (name) => {
  const file = keyOf(name)
  let conflicts = 0
  forAll((dice) => {
    const { before, after } = pairsOf(name, dice)
    const files = filesWith(file, before)
    const mine = diffFiles(files, filesWith(file, after)).find(
      (op) => op.op === 'set' && JSON.stringify(op.to) !== '{}' && JSON.stringify(op.to) !== '[]',
    )
    if (mine?.op !== 'set') return
    const local = transaction('local', [mine])
    const remote = transaction('remote', [{ ...mine, to: 'theirs' }])
    const newest = applied(files, remote.ops[0]!).files
    const conflict = { reason: 'stale-value', file, path: mine.path, found: 'theirs' }
    expect(rebase([local], [remote], newest)).toMatchObject({
      rebased: [],
      conflicts: [{ transaction: 'local', conflict }],
    })
    // The files from before hide what the others wrote. The answer says that all is well, and it is wrong.
    const wrong = rebase([local], [remote], files)
    expect(wrong).toEqual({ rebased: [local], conflicts: [] })
    expect(applyOp(newest, wrong.rebased[0]!.ops[0]!).ok).toBe(false)
    conflicts += 1
  }, cases)
  expect(conflicts).toBeGreaterThan(0)
})

test.each(Object.keys(contentKinds))('two people who edit one %s file keep both edits or see a conflict', (name) => {
  const file = keyOf(name)
  forAll((dice) => {
    const { before, after } = pairsOf(name, dice)
    const files = filesWith(file, before)
    const theirs = canonicalize(kindOf(name), changed(before, dice))
    const remote = transaction('remote', diffFiles(files, filesWith(file, theirs)))
    const newest = filesWith(file, theirs)
    const local = diffFiles(files, filesWith(file, after)).map((op, index) => transaction(`local-${index}`, [op]))
    const { rebased, conflicts } = rebase(local, [remote], newest)
    expect(new Set([...rebased.map(({ id }) => id), ...conflicts.map((one) => one.transaction)]).size).toBe(
      local.length,
    )
    let state = newest
    for (const { ops } of rebased) for (const op of ops) state = applied(state, op).files
    // Taking the local edits back leaves the remote work whole, so none of them wrote over it.
    for (const { ops } of rebased.toReversed())
      for (const op of ops.toReversed()) state = applied(state, invertOp(op)).files
    expect(state).toEqual(newest)
  }, cases)
})

/** Build each registered kind with the real schemas of its targets. Translation keys identify languages and notes. */
function linkedGame(name: string, original = 'original') {
  const files = new Map<string, Json>()
  const content: Json[] = []
  const assets: { id: string; kind: string; uid: string; path: string }[] = []
  const add = (kind: string, id: string, target: 'file' | 'asset' | 'voice' = 'file') => {
    const uid = firstUid(kind, id)
    const path = keyOf(kind, id)
    if (target === 'asset' || !kinds.has(kind)) {
      assets.push({ id, uid, kind, path: 'assets/' + id })
      return
    }
    const samples = values.get(kind)!
    const sample =
      target === 'voice'
        ? samples.find((value) => value && typeof value === 'object' && 'voice' in value)!
        : samples[0]!
    files.set(path, canonicalize(kinds.get(kind)!, { ...(sample as object), id, uid }))
    content.push({ id, uid, kind, path })
  }
  const top = () =>
    files.set(
      'automata.json',
      canonicalize(kinds.get('manifest')!, {
        format: 2,
        id: 'game',
        uid: firstUid('manifest', 'game'),
        name: 'Game',
        size: [320, 180],
        languages: ['en'],
        start: 'play',
        content,
        assets,
      }),
    )
  if (name !== 'manifest') add(name, original)
  top()
  for (;;) {
    const missing = referenceGraph(files, kinds).edges.find((edge) => !edge.found)
    if (!missing) break
    if (files.has(keyOf(missing.kind, missing.id))) throw Error('Conflicting sample id ' + missing.id)
    if (assets.some((row) => row.id === missing.id && row.kind === missing.kind))
      throw Error('Unresolved asset ' + missing.id)
    const target = missing.kind !== 'sound' ? 'file' : soundDefinitionPath(missing.path) ? 'voice' : 'asset'
    add(missing.kind, missing.id, target)
    top()
  }
  return files
}

test.each(Object.keys(contentKinds).filter((name) => !['messageNotes', 'messages'].includes(name)))(
  'rename the id of a %s file and leave the project clean',
  (name) => {
    const files = linkedGame(name)
    const graph = referenceGraph(files, kinds)
    const plan = renameOps(files, graph, name, name === 'manifest' ? 'game' : 'original', 'renamed')
    if (!plan.ok) throw Error(JSON.stringify(plan.problems))
    const after = committed(files, plan.value).files
    expect(referenceGraph(after, kinds).nodes.some((node) => node.kind === name && node.id === 'renamed')).toBe(true)
    expect(checkProject(after, kinds)).toEqual([])
  },
)

test('renaming the audio layout keeps the file and manifest path at config/audio.json', () => {
  const files = linkedGame('audioBusLayout', 'audio')
  const plan = renameOps(files, referenceGraph(files, kinds), 'audioBusLayout', 'audio', 'renamed')
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const after = committed(files, plan.value).files
  expect(after.get('config/audio.json')).toMatchObject({ id: 'renamed' })
  expect(after.has('config/renamed.json')).toBe(false)
  expect(checkProject(after, kinds)).toEqual([])
})

test('renaming a scene in a content folder moves its file with its id', () => {
  const files = linkedGame('scene2D')
  const graph = referenceGraph(files, kinds)
  expect(graph.nodes.find((node) => node.kind === 'scene2D')?.fixedPath).toBeUndefined()
  const plan = renameOps(files, graph, 'scene2D', 'original', 'renamed')
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const after = committed(files, plan.value).files
  expect(after.has('content/original.json')).toBe(false)
  expect(after.get('content/renamed.json')).toMatchObject({ id: 'renamed' })
  expect(checkProject(after, kinds)).toEqual([])
})
