import { expect, test } from 'bun:test'
import {
  type Json,
  type ContentFiles,
  applyTransaction,
  canonicalize,
  checkProject,
  firstUid,
  projectKinds,
  referenceGraph,
  renameOps,
  repairOps,
} from '@automataframework/core'
import { compileEnvironment3D, environment3D } from '@automataframework/worlds'
import { prefab3D, scene3D } from '@automataframework/3d/scene'
import { contentKinds } from './lib/content-kinds.ts'

const kinds = projectKinds(contentKinds)
const pathOf = (id: string) => 'content/' + id + '.json'
function project(...sources: { kind: string; id: string }[]) {
  const files = new Map<string, Json>()
  const content = sources.map((source) => {
    const { kind, id } = source
    const uid = firstUid(kind, id)
    const path = pathOf(id)
    files.set(path, canonicalize(kinds.get(kind)!, { ...source, uid }))
    return { id, kind, path, uid }
  })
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
      assets: [],
      content,
    }),
  )
  return files
}
function apply(files: ContentFiles, plan: ReturnType<typeof renameOps>) {
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const result = applyTransaction(
    files,
    { id: 'rename', author: 'test', base: 0, label: 'Rename', ops: plan.value },
    kinds,
  )
  if (!result.ok) throw Error(JSON.stringify(result.conflicts))
  expect(checkProject(result.files, kinds)).toEqual([])
  return result.files
}

const box = { position3D: { x: 1, y: 2, z: 3 }, size3D: { x: 3, y: 4, z: 5 } }
const arrival = { environment: 'port', sector: 'dock', portal: 'gate' }
function room(id: string, to: string | typeof arrival) {
  return environment3D({
    id,
    kind: 'environment3D',
    format: 2,
    pieces: {},
    sectors: ['dock', 'hall', 'roof'].map((name) => ({
      position3D: box.position3D,
      size3D: box.size3D,
      id: name,
      floor: 'wood',
    })),
    portals: [{ ...box, id: 'gate', from: 'dock', to, cost: 1 }],
  })
}
const port = room('port', 'hall')
const yard = room('yard', arrival)
test('a portal checks its arrival in the named environment and keeps only its local route', () => {
  const files = project(yard, port)
  expect(checkProject(files, kinds)).toEqual([])
  expect(
    referenceGraph(files, kinds)
      .edges.filter((edge) => edge.file === pathOf('yard'))
      .map(({ kind, id, found }) => [kind, id, found]),
  ).toEqual([
    ['environment3D', 'port', true],
    ['sector', 'dock', true],
    ['sector', 'dock', true],
    ['portal', 'gate', true],
  ])
  expect(compileEnvironment3D(yard).paths.graph?.edges).toEqual([{ id: 'gate-in', from: 'dock', to: 'gate', cost: 1 }])
  const disconnected = room('yard', { ...arrival, sector: 'roof' })
  expect(checkProject(project(disconnected, port), kinds)).toMatchObject([
    { path: ['portals', 0, 'to', 'portal'], message: expect.stringContaining('roof') },
  ])
})

for (const key of ['environment', 'sector', 'portal'] as const) {
  test('a missing destination ' + key + ' belongs to its own field in the source file', () => {
    const broken = room('yard', { ...arrival, [key]: 'missing' })
    const files = project(broken, port)
    const path = ['portals', 0, 'to', key]
    expect(referenceGraph(files, kinds).edges).toContainEqual(
      expect.objectContaining({ path, found: false, id: 'missing' }),
    )
    expect(checkProject(files, kinds)).toMatchObject([
      { file: pathOf('yard'), path, message: expect.stringContaining('missing') },
    ])
  })
}

const lamp = prefab3D({ format: 1, id: 'lamp', kind: 'prefab3D', objects: [{ id: 'bulb' }] })
const pair = prefab3D({ ...lamp, id: 'pair', objects: [{ id: 'post', prefab: 'lamp' }] })
const street = scene3D({
  format: 2,
  kind: 'scene3D',
  id: 'street',
  prefabs: { line: { objects: [{ id: 'one', prefab: 'lamp' }] } },
  objects: [
    { id: 'left', prefab: 'line' },
    { id: 'right', prefab: 'pair', overrides: { 'post/bulb': { visible: false } } },
  ],
})
const square = scene3D({
  ...street,
  id: 'square',
  prefabs: { lamp: { objects: [] } },
  objects: [{ id: 'own', prefab: 'lamp' }],
})
test('a missing file, a bad instance path and a cycle are project errors', () => {
  expect(checkProject(project(pair), kinds)).toMatchObject([{ file: pathOf('pair'), path: ['objects', 0, 'prefab'] }])
  expect(checkProject(project(street, pair, prefab3D({ ...lamp, objects: [] })), kinds)).toMatchObject([
    { file: pathOf('street'), path: ['objects', 1, 'overrides', 'post/bulb'] },
  ])
  const loop = project(pair, prefab3D({ ...lamp, objects: [{ id: 'again', prefab: 'pair' }] }))
  expect(checkProject(loop, kinds)).toContainEqual(
    expect.objectContaining({ file: pathOf('pair'), message: expect.stringContaining('loop') }),
  )
  const files = project(street, pair, lamp)
  expect(renameOps(files, referenceGraph(files, kinds), 'prefab3D', 'lamp', 'line').ok).toBe(false)
})

test('a partial light override checks the inherited sun and reports the instance field', () => {
  const light3D = {
    id: 'key',
    type: 'sun',
    direction3D: { x: 0, y: 1, z: 0 },
    lux: 90000,
    colour: '#ffffff',
    linearColour: [1, 1, 1],
  }
  const source = prefab3D({ ...lamp, objects: [{ id: 'bulb', components: { light3D } }] })
  function check(change: object) {
    const overrides = { bulb: { components: { light3D: change } } }
    const scene = scene3D({ ...street, prefabs: {}, objects: [{ id: 'post', prefab: 'lamp', overrides }] })
    return checkProject(project(source, scene), kinds)
  }
  expect(check({ lux: 50000 })).toEqual([])
  expect(check({ kelvin: 5900 })).toMatchObject([
    {
      file: pathOf('street'),
      path: ['objects', 0, 'overrides', 'bulb', 'components', 'light3D', 'kelvin'],
      message: expect.stringContaining('both kelvin and linearColour'),
    },
  ])
})

for (const repair of [false, true]) {
  const action = repair ? 'repair' : 'rename'
  function change(files: Map<string, Json>, kind: string, from: string, to: string) {
    expect(checkProject(files, kinds)).toEqual([])
    const file = pathOf(from)
    if (repair) files.set(file, { ...(files.get(file) as object), id: to })
    const graph = referenceGraph(files, kinds)
    return apply(files, repair ? repairOps(files, graph) : renameOps(files, graph, kind, from, to))
  }
  test(action + ' updates file references across scenes without changing inline names', () => {
    const result = change(project(street, square, lamp, pair), 'prefab3D', 'lamp', 'light')
    expect(result.get(pathOf('pair'))).toMatchObject({ objects: [{ prefab: 'light' }] })
    expect(result.get(pathOf('street'))).toMatchObject({ prefabs: { line: { objects: [{ prefab: 'light' }] } } })
    expect(result.get(pathOf('square'))).toMatchObject({ objects: [{ prefab: 'lamp' }] })
  })
  test(action + ' carries a portal to the renamed environment', () => {
    const result = change(project(yard, port), 'environment3D', 'port', 'harbour')
    expect(result.get(pathOf('yard'))).toMatchObject({ portals: [{ to: { ...arrival, environment: 'harbour' } }] })
  })
}
