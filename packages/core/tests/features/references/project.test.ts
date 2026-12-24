import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  applyTransaction,
  canonicalize,
  checkProject,
  coreKinds,
  envelope,
  field,
  firstUid,
  invertTransaction,
  kind,
  loadGame,
  projectKinds,
  referenceGraph,
  renameOps,
  repairOps,
  uidIndex,
  type Json,
  type AtomicOp,
} from '../../../src/index.ts'

const room = kind({
  name: 'room',
  path: 'content/{id}.json',
  format: 1,
  schema: z.strictObject({
    ...envelope('room', 1, z.string()),
    exits: z.array(z.object({ to: field(z.string(), { label: 'Destination', reference: 'room' }).optional() })),
    pictures: field(z.record(z.string(), z.string()).optional(), { label: 'Pictures', reference: 'image' }),
    sprite: z.string().optional(),
  }),
  moreReferences(value) {
    return value.sprite ? [{ kind: 'image', id: value.sprite + '-normal', path: ['sprite'] }] : []
  },
  check(value, project) {
    return value.exits.length > 2
      ? [
          {
            file: project.find('room', value.id)!,
            path: ['exits'],
            message: 'Too many exits.',
            fix: 'Use at most two exits.',
          },
        ]
      : []
  },
})
const kinds = projectKinds({ ...coreKinds, room })
const hall = 'rooms/hall.json'
const yard = 'rooms/yard.json'
const manifest = 'automata.json'
const content = (id: string, to: string) => ({
  format: 1,
  id,
  uid: firstUid('room', id),
  kind: 'room',
  exits: [{ to }],
})
function game() {
  const files = new Map<string, Json>([
    [hall, content('hall', 'yard')],
    [yard, content('yard', 'hall')],
  ])
  const rows = ['hall', 'yard'].map((id) => ({
    id,
    uid: firstUid('room', id),
    kind: 'room',
    path: 'rooms/' + id + '.json',
  }))
  files.set(
    manifest,
    canonicalize(coreKinds.manifest, {
      format: 2,
      id: 'game',
      uid: firstUid('manifest', 'game'),
      name: 'Game',
      size: [320, 180],
      languages: ['en'],
      start: 'play',
      content: rows,
      assets: [],
    }),
  )
  return files
}
const run = (files: Map<string, Json>, ops: readonly AtomicOp[], registered = kinds) => {
  const transaction = { id: 'test', author: 'test', label: 'Repair', base: 0, ops }
  const applied = applyTransaction(files, transaction, registered)
  if (!applied.ok) throw Error(JSON.stringify(applied.conflicts))
  const back = applyTransaction(
    applied.files,
    invertTransaction({ ...transaction, ops: applied.ops }, 'undo', 1),
    registered,
  )
  if (!back.ok) throw Error(JSON.stringify(back.conflicts))
  expect(back.files).toEqual(files)
  return applied.files
}

test('nested fields, extra references, code and project checks share a project view', () => {
  const files = game()
  expect(checkProject(files, kinds)).toEqual([])
  files.set(hall, {
    ...content('hall', 'yard'),
    pictures: { tile: 'floor' },
    sprite: 'cat',
    exits: [{ to: 'yard' }, {}, {}],
  })
  const graph = referenceGraph(files, kinds, new Map([['src/code.ts', "// room\nenter('yard')"]]))
  expect(graph.code).toEqual([{ file: 'src/code.ts', line: 2, id: 'yard' }])
  expect(graph.edges.filter((edge) => !edge.found).map((edge) => edge.id)).toEqual(['floor', 'cat-normal'])
  const problems = checkProject(files, kinds, {
    checks: [
      (project) => {
        expect(project.file(project.find('room', 'hall')!)).toEqual(files.get(hall))
        return [{ file: hall, path: [], message: 'Extra check', fix: 'Fix it.' }]
      },
    ],
  })
  expect(problems.map((problem) => problem.message)).toEqual(expect.arrayContaining(['Too many exits.', 'Extra check']))
})

test('a missing target has identical text and fix in the game and project checker', async () => {
  const files = game()
  files.set(hall, content('hall', 'gone'))
  files.set('unlisted.json', content('gone', 'yard'))
  const result = await loadGame(async (file) => JSON.stringify(files.get(file)), undefined, { kinds: { room } })
  if (result.ok) throw Error('Missing reference accepted')
  const [problem] = checkProject(files, kinds, {
    checks: [
      (project) => {
        expect(project.find('room', 'gone')).toBeUndefined()
        expect(project.file('unlisted.json')).toEqual(files.get('unlisted.json'))
        return []
      },
    ],
  })
  expect(problem).toMatchObject({ file: hall, path: ['exits', 0, 'to'] })
  expect(result.problems).toEqual([{ file: hall, line: 1, message: problem!.message, fix: problem!.fix }])
})

test('rename refuses occupied ids, invalid ids and case-insensitive key collisions, and is reversible', () => {
  const files = game()
  files.set('rooms/LOFT.json', content('spare', 'yard'))
  const graph = referenceGraph(files, kinds)
  for (const to of ['hall', 'bad name', 'loft']) expect(renameOps(files, graph, 'room', 'yard', to).ok).toBe(false)
  const plan = renameOps(files, graph, 'room', 'yard', 'garden')
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const result = run(files, plan.value)
  expect(result.get('rooms/garden.json')).toMatchObject({ id: 'garden', uid: firstUid('room', 'yard') })
  expect(result.get(hall)).toMatchObject({ exits: [{ to: 'garden' }] })
  expect(checkProject(result, kinds)).toEqual([])
})

test('when both rows name copies the later key gets the first free id, regardless of read order', () => {
  const files = game()
  const copy = 'z/yard.json'
  files.set(copy, files.get(yard)!)
  files.set('other.json', content('yard-2', 'yard'))
  const old = files.get(manifest) as { content: Json[] }
  files.set(manifest, { ...old, content: [{ ...(old.content[1] as object), path: copy }, ...old.content] })
  expect(uidIndex(files).twice).toEqual([{ uid: firstUid('room', 'yard'), files: [yard, copy] }])
  const fix = (input: Map<string, Json>) => {
    const plan = repairOps(input, referenceGraph(input, kinds))
    if (!plan.ok) throw Error(JSON.stringify(plan.problems))
    const result = run(input, plan.value)
    expect(result.has(copy)).toBe(false)
    expect(result.get('z/yard-3.json')).toMatchObject({ id: 'yard-3' })
    expect(result.get(hall)).toMatchObject({ exits: [{ to: 'yard' }] })
    expect(checkProject(result, kinds)).toEqual([])
    expect(repairOps(result, referenceGraph(result, kinds))).toEqual({ ok: true, value: [] })
    return JSON.stringify([...result.keys()].toSorted().map((file) => [file, result.get(file)]))
  }
  expect(fix(files)).toBe(fix(new Map([...files].toReversed())))
})

test('an unmatched row is an error and an asset cannot be moved on size alone', () => {
  const files = game()
  files.delete(hall)
  files.set(manifest, {
    ...(files.get(manifest) as object),
    assets: [{ id: 'cat', uid: firstUid('image', 'cat'), kind: 'image', path: 'cat.png', budget: { bytes: 10 } }],
  })
  const assets = new Map([['dog.png', { bytes: 11 }]])
  expect(checkProject(files, kinds, { assets }).some((problem) => problem.message.includes('asset-missing'))).toBe(true)
  assets.set('cat.png', { bytes: 11 })
  expect(checkProject(files, kinds, { assets }).some((problem) => problem.message.includes('budget'))).toBe(true)
  expect(repairOps(files, referenceGraph(files, kinds), assets)).toEqual({ ok: true, value: [] })
})

test('a hand-edited uid that matches a neighbour is restored only in the changed file', () => {
  const files = game()
  files.set(hall, { ...content('hall', 'yard'), uid: firstUid('room', 'yard') })
  const plan = repairOps(files, referenceGraph(files, kinds))
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  expect(plan.value).toHaveLength(1)
  expect(run(files, plan.value)).toEqual(game())
})

test('two unlisted copies keep the earlier key, even when discovered last', () => {
  const files = game()
  files.set('z/den.json', content('den', 'yard'))
  files.set('a/den.json', content('den', 'yard'))
  const plan = repairOps(files, referenceGraph(files, kinds))
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const result = run(files, plan.value)
  expect(result.get('a/den.json')).toEqual(files.get('a/den.json'))
  expect(result.get('z/den-2.json')).toMatchObject({ id: 'den-2' })
  expect(checkProject(result, kinds)).toEqual([])
})

function withAsset() {
  const files = game()
  const uid = firstUid('image', 'cat')
  const settings = kind({
    name: 'assetSettings',
    format: 1,
    path: 'content/assets/{id}.meta.json',
    schema: z.strictObject(envelope('assetSettings', 1, z.string())),
  })
  const registered = new Map(kinds).set('assetSettings', settings)
  files.set(manifest, {
    ...(files.get(manifest) as object),
    assets: [{ id: 'cat', uid, kind: 'image', path: 'cat.png' }],
  })
  files.set('content/assets/cat.meta.json', { format: 1, id: 'cat', uid, kind: 'assetSettings' })
  files.set(yard, { ...content('yard', 'hall'), pictures: { pet: 'cat' } })
  return { files, uid, registered }
}

test('a copied settings file sorts before its asset but the original keeps its uid', () => {
  const { files, registered } = withAsset()
  const original = 'content/assets/cat.meta.json'
  files.set('a/cat.meta.json', files.get(original)!)
  const plan = repairOps(files, referenceGraph(files, registered))
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const after = run(files, plan.value, registered)
  expect(after.get(original)).toEqual(files.get(original))
  expect(after.get(manifest)).toEqual(files.get(manifest))
  expect(after.get('content/assets/cat-2.meta.json')).toMatchObject({
    id: 'cat-2',
    uid: firstUid('assetSettings', 'cat'),
  })
  expect(checkProject(after, registered)).toEqual([])
  expect(repairOps(after, referenceGraph(after, registered))).toEqual({ ok: true, value: [] })
})

test('a changed settings uid is restored without assigning a new uid to its neighbour', () => {
  const { files, registered } = withAsset()
  const original = 'content/assets/cat.meta.json'
  const neighbour = content('den', 'yard')
  files.set('z/den.json', neighbour)
  const before = new Map(files)
  files.set(original, { ...(files.get(original) as object), uid: neighbour.uid })
  const plan = repairOps(files, referenceGraph(files, registered))
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  expect(run(files, plan.value, registered)).toEqual(before)
})

test('renaming an asset keeps its settings and uid together and leaves its bytes alone', () => {
  const { files, uid, registered } = withAsset()
  const plan = renameOps(files, referenceGraph(files, registered), 'image', 'cat', 'kitten')
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const after = run(files, plan.value, registered)
  expect(after.get('content/assets/kitten.meta.json')).toMatchObject({ id: 'kitten', uid })
  expect(after.get(manifest)).toMatchObject({ assets: [{ id: 'kitten', uid, path: 'cat.png' }] })
  expect(checkProject(after, registered)).toEqual([])
})

test('fixed kinds use the declared key even without a row', () => {
  const paths = {
    manifest: 'automata.json',
    export: 'config/export.json',
    assetSettings: 'content/assets/{id}.meta.json',
    messages: 'messages/{id}.json',
    messageNotes: 'messages/{id}.json',
    extension: 'extensions/{id}/extension.json',
    testState: 'tests/states/{id}.json',
  }
  for (const [name, path] of Object.entries(paths)) {
    const registered = new Map(kinds)
    if (!registered.has(name))
      registered.set(name, kind({ name, path, format: 1, schema: z.object(envelope(name, 1, z.string())) }))
    const files = game()
    files.set('wrong.json', { format: 1, id: 'extra', uid: firstUid(name, 'extra'), kind: name })
    expect(checkProject(files, registered)).toContainEqual(
      expect.objectContaining({ file: 'wrong.json', fix: 'Move it to ' + path + '.' }),
    )
  }
  const files = game()
  files.set('messages/shop/en.json', { id: 'Identifier', kind: 'Kind', uid: 'Lasting name' })
  expect(checkProject(files, kinds)).toEqual([])
  expect(referenceGraph(files, kinds).nodes.some((node) => node.file.startsWith('messages/'))).toBe(false)
})

test('a missing row reserves its key and a stale graph cannot rename a different target', () => {
  const files = game()
  const top = files.get(manifest) as { content: Json[] }
  files.set(manifest, {
    ...top,
    content: [...top.content, { id: 'gone', uid: firstUid('room', 'gone'), kind: 'room', path: 'rooms/loft.json' }],
  })
  const graph = referenceGraph(files, kinds)
  expect(renameOps(files, graph, 'room', 'yard', 'loft').ok).toBe(false)
  files.set(yard, content('park', 'hall'))
  expect(renameOps(files, graph, 'room', 'yard', 'garden').ok).toBe(false)
})

test('a missing file still reserves its id during a hand rename', () => {
  const files = game()
  files.delete(hall)
  const top = files.get(manifest) as { content: { path: string }[] }
  top.content[0]!.path = 'other/hall.json'
  files.set(yard, { ...content('yard', 'hall'), id: 'hall' })
  expect(repairOps(files, referenceGraph(files, kinds)).ok).toBe(false)
})

test('a missing row needs a unique unlisted file of the same kind to offer a move', () => {
  const files = game()
  const value = content('hall', 'yard')
  files.delete(hall)
  const check = () => checkProject(files, kinds).find(({ message }) => message.startsWith(hall))
  files.set('first.json', value)
  expect(check()?.message).toBe(hall + ' moved to first.json.')
  files.set('second.json', value)
  expect(check()?.message).toBe(hall + ' is not there.')
  files.delete('second.json')
  files.set('first.json', { ...value, kind: 'other' })
  expect(check()?.message).toBe(hall + ' is not there.')
  files.delete('first.json')
  files.set(yard, value)
  expect(check()?.message).toBe(hall + ' is not there.')
})

test('code mentions follow file names regardless of source discovery order', () => {
  const sources = new Map([
    ['z.ts', "go('hall')"],
    ['a.ts', "go('yard')"],
  ])
  const code = referenceGraph(game(), kinds, sources).code
  expect(code.map(({ file }) => file)).toEqual(['a.ts', 'z.ts'])
  expect(referenceGraph(game(), kinds, new Map([...sources].toReversed())).code).toEqual(code)
})
