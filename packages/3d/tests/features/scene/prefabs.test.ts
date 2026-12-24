import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  applyTransaction,
  canonicalize,
  contentHash,
  invertTransaction,
  projectKinds,
  rebase,
  writeContent,
  type AtomicOp,
  type ContentFiles,
  type Json,
} from '@automataframework/core'
import {
  changeObject3D,
  openScene3D,
  prefab3D,
  prefabKind3D,
  resolveScene3D,
  scene3D,
  sceneKind3D,
  sceneKinds3D,
  type Scene3D,
} from '../../../src/scene.ts'

const lamp = prefab3D({
  format: 1,
  kind: 'prefab3D',
  id: 'lamp',
  objects: [{ id: 'bulb', visible: false, tags: ['glass'] }],
})
const yard = scene3D({
  format: 2,
  kind: 'scene3D',
  id: 'yard',
  objects: [
    { id: 'east', prefab: 'lamp' },
    { id: 'west', prefab: 'lamp' },
  ],
})
const kinds = projectKinds(sceneKinds3D)

test('one scene in code and JSON has identical canonical bytes and hashes', () => {
  const input = JSON.parse(
    '{"objects":[{"prefab":"lamp","id":"east"},{"id":"west","prefab":"lamp"}],"kind":"scene3D","id":"yard","format":2}',
  )
  const file = sceneKinds3D.scene3D.schema.parse(input)
  const prefab = sceneKinds3D.prefab3D.schema.parse(
    JSON.parse('{"format":1,"kind":"prefab3D","id":"lamp","objects":[{"id":"bulb","tags":["glass"],"visible":false}]}'),
  )
  for (const [code, json] of [
    [yard, file],
    [lamp, prefab],
  ] as const) {
    const kind = sceneKinds3D[code.kind]
    expect(writeContent(kind, code)).toBe(writeContent(kind, json))
    expect(contentHash(kind, code)).toBe(contentHash(kind, json))
  }
  expect(resolveScene3D(file, undefined, { lamp: prefab })).toEqual(resolveScene3D(yard, undefined, { lamp }))
})

test('inner, outer and saved patches keep sibling fields linked to the file', () => {
  const components = {
    light: z.strictObject({
      strength: z.number(),
      tint: z.strictObject({ red: z.number(), blue: z.number().default(1) }),
    }),
    sound: z.string(),
  }
  const source = prefabKind3D({ components }).schema.parse({
    ...lamp,
    objects: [{ id: 'bulb', components: { light: { strength: 4, tint: { red: 2, blue: 3 } }, sound: 'buzz' } }],
  })
  const group = {
    objects: [{ id: 'post', prefab: 'lamp', overrides: { bulb: { components: { light: { tint: { red: 5 } } } } } }],
  }
  const scene = sceneKind3D({ components }).schema.parse({
    ...yard,
    prefabs: { pair: group },
    objects: [{ id: 'left', prefab: 'pair', overrides: { 'post/bulb': { components: { light: { strength: 7 } } } } }],
  })
  const state = openScene3D(scene)
  changeObject3D(state, 'left/post/bulb', { components: { light: { tint: { red: 9 } } } })
  changeObject3D(state, 'left/post/bulb', { visible: false })
  const resolve = () => resolveScene3D(scene, state, { lamp: source }).objects[2]!
  expect(resolve().components).toEqual({ light: { strength: 7, tint: { red: 9, blue: 3 } }, sound: 'buzz' })
  expect(resolve().fields).toMatchObject({
    'components.light.strength': 'overridden',
    'components.light.tint.red': 'overridden',
    'components.light.tint.blue': 'inherited',
    'components.sound': 'inherited',
    visible: 'overridden',
  })
  source.objects[0]!.components!.light = { strength: 6, tint: { red: 3, blue: 8 } }
  expect(resolve().components?.light).toEqual({ strength: 7, tint: { red: 9, blue: 8 } })
  expect(resolveScene3D(scene, undefined, { lamp: source }).objects[2]?.components?.light).toEqual({
    strength: 7,
    tint: { red: 5, blue: 8 },
  })
})

test('a file can nest files and an inline group can lead into a file cycle', () => {
  const pair = prefab3D({ ...lamp, id: 'pair', objects: [{ id: 'post', prefab: 'lamp' }] })
  const scene = scene3D({
    ...yard,
    prefabs: { row: { objects: [{ id: 'one', prefab: 'pair' }] } },
    objects: [{ id: 'east', prefab: 'row' }],
  })
  expect(resolveScene3D(scene, undefined, { lamp, pair }).objects.at(-1)?.id).toBe('east/one/post/bulb')
  const loop = prefab3D({ ...lamp, objects: [{ id: 'again', prefab: 'pair' }] })
  expect(() => resolveScene3D(scene, undefined, { lamp: loop, pair })).toThrow('loop')
  expect(() => resolveScene3D(scene, undefined, { pair })).toThrow('lamp')
})

const file = 'content/yard.json'
const source = 'content/lamp.json'
const files = new Map<string, Json>([
  [file, canonicalize(sceneKinds3D.scene3D, yard)],
  [source, canonicalize(sceneKinds3D.prefab3D, lamp)],
])
const path = ['objects', { id: 'east/bulb' }, 'visible']
function edit(before: ContentFiles, ops: readonly AtomicOp[]) {
  const transaction = { id: 'edit', base: 0, author: 'test', label: 'Edit lamp', ops }
  const result = applyTransaction(before, transaction, kinds)
  if (!result.ok) throw Error(JSON.stringify(result.conflicts))
  const back = applyTransaction(result.files, invertTransaction({ ...transaction, ops: result.ops }, 'undo', 1), kinds)
  if (!back.ok) throw Error(JSON.stringify(back.conflicts))
  expect(back.files).toEqual(before)
  return result.files
}
test('revert one field and apply the other to the prefab in one undoable transaction', () => {
  const tags = ['objects', { id: 'east/bulb' }, 'tags']
  const changed = edit(files, [
    { op: 'set', file, path, to: true },
    { op: 'set', file, path: tags, to: [] },
  ])
  const reverted = edit(changed, [{ op: 'set', file, path: tags, from: [] }])
  const instance = (reverted.get(file) as Scene3D).objects[0]!
  expect(instance.overrides).toEqual({ bulb: { visible: true } })
  expect(JSON.parse(writeContent(sceneKinds3D.scene3D, reverted.get(file))).objects[0].overrides).toEqual({
    bulb: { visible: true },
  })
  const applied = edit(reverted, [
    { op: 'set', file: source, path: ['objects', { id: 'bulb' }, 'visible'], from: false, to: true },
    { op: 'set', file, path, from: true },
  ])
  expect(applied.get(file)).toEqual(files.get(file))
  expect(applied.get(source)).toMatchObject({ objects: [{ id: 'bulb', tags: ['glass'] }] })
  expect(
    resolveScene3D(yard, undefined, { lamp: applied.get(source) as typeof lamp }).objects.map((item) => item.visible),
  ).toEqual([true, true, true, true])
})

test('setting an inherited value pins it until a single nested field is reverted', () => {
  const height = ['objects', { id: 'east/bulb' }, 'position3D', 'y']
  const width = ['objects', { id: 'east' }, 'overrides', 'bulb', 'position3D', 'x']
  const pinned = edit(files, [
    { op: 'set', file, path: height, to: 0 },
    { op: 'set', file, path: width, to: 5 },
  ])
  const moved = prefab3D({ ...lamp, objects: [{ id: 'bulb', position3D: { x: 1, y: 2, z: 3 } }] })
  const bulb = (content: ContentFiles) =>
    resolveScene3D(content.get(file) as Scene3D, undefined, { lamp: moved }).objects[1]!
  expect(bulb(pinned).position3D).toEqual({ x: 5, y: 0, z: 3 })
  expect(bulb(pinned).fields).toMatchObject({ 'position3D.y': 'overridden', 'position3D.z': 'inherited' })
  const reverted = edit(pinned, [{ op: 'set', file, path: height, from: 0 }])
  expect(bulb(reverted).position3D).toEqual({ x: 5, y: 2, z: 3 })
  expect(bulb(reverted).fields['position3D.y']).toBe('inherited')
  const stale = applyTransaction(
    reverted,
    { id: 'stale', author: 'test', label: 'stale', base: 0, ops: [{ op: 'set', file, path: width, from: 3, to: 8 }] },
    kinds,
  )
  expect(stale).toMatchObject({ ok: false, conflicts: [{ reason: 'stale-value' }] })
})

test('rebasing a revert keeps an independent override and undo preserves an existing empty record', () => {
  const withEmpty = new Map(files)
  withEmpty.set(
    file,
    canonicalize(sceneKinds3D.scene3D, { ...yard, objects: [{ id: 'east', prefab: 'lamp', overrides: {} }] }),
  )
  edit(withEmpty, [{ op: 'set', file, path, to: true }])
  const pinned = edit(files, [
    { op: 'set', file, path, to: true },
    { op: 'set', file, path: ['objects', { id: 'east/bulb' }, 'tags'], to: ['new'] },
  ])
  const revert = { op: 'set', file, path, from: true } as const
  const transaction = { id: 'one', base: 0, author: 'test', label: 'Revert visibility', ops: [revert] }
  const result = rebase([transaction], [], pinned)
  const reverted = edit(pinned, result.rebased[0]!.ops)
  expect((reverted.get(file) as Scene3D).objects[0]?.overrides).toEqual({ bulb: { tags: ['new'] } })
})
