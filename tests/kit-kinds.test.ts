import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import {
  canonicalFiles,
  checkFile,
  checkProject,
  contentValue,
  firstUid,
  loadGame,
  projectKinds,
  readContent,
  referenceGraph,
  upgradeFiles,
  writeContent,
  type Json,
} from '@automataframework/core'
import { blueprint3D, sceneKinds3D } from '@automataframework/3d/scene'
import { blueprintSchema3D, compileBlueprint3D, kitLibrary3D } from '@automataframework/build-3d'
import { registrationOf } from '../packages/core/src/content-set/registry.ts'
import { contentKinds } from './lib/content-kinds.ts'
import { kindOf, text } from './lib/content-files.ts'

const example = (name: string) => text('docs/examples/' + name + '.json')
const kinds = projectKinds(contentKinds)
const manifest = {
  format: 2,
  id: 'game',
  name: 'Harbour',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  assets: [],
}

for (const name of ['prop3D', 'sound', 'blueprint3D']) {
  const kind = kindOf(name)
  test(name + ' upgrades once to the canonical public example', () => {
    const { uid, id, ...rest } = JSON.parse(example(name))
    const path = kind.path.replace('{id}', id)
    const entry = { kind: name, id, path }
    const before = { id, ...rest }
    if (name === 'blueprint3D') {
      delete before.format
      delete before.kind
      delete before.body[0].id
      delete before.body[0].body[0].id
    }
    const files = { 'automata.json': { ...manifest, content: [entry] }, [path]: before }
    const changes = upgradeFiles(files, contentKinds)
    expect(uid).toBe(firstUid(name, id))
    expect(changes['automata.json']).toMatchObject({ content: [{ ...entry, uid }] })
    expect(writeContent(kind, changes[path])).toBe(example(name))
    expect(upgradeFiles({ ...files, ...changes }, contentKinds)).toEqual({})
    const texts = { 'automata.json': JSON.stringify(files['automata.json']), [path]: JSON.stringify(before) }
    const saved = canonicalFiles(texts, contentKinds)
    expect(saved[path]).toBe(example(name))
    expect(canonicalFiles({ ...texts, ...saved }, contentKinds)).toEqual({})
    const future = { ...JSON.parse(example(name)), format: 2 }
    expect(readContent(kind, future)).toMatchObject({ ok: false, problems: [{ path: ['format'] }] })
    expect(canonicalFiles({ ...saved, [path]: JSON.stringify(future) }, contentKinds)[path]).toBeUndefined()
  })

  test(name + ' editor schema', () => {
    const shape = registrationOf(name, kind).shape
    expect(shape).toBeDefined()
    expect(shape).not.toHaveProperty('~standard')
    const json = JSON.stringify(shape)
    expect(json).not.toContain('~standard')
    expect(JSON.parse(json)).toMatchSnapshot()
  })
}

test('all 21 packaged kits are canonical and compile from either form', () => {
  const folder = 'packages/build-3d/kits/'
  const kits = kitLibrary3D()
  expect(kits).toHaveLength(21)
  for (const file of readdirSync(folder).filter((path) => path.endsWith('.json'))) {
    const source = readFileSync(folder + file, 'utf8').replaceAll('\r\n', '\n')
    const kit = blueprint3D.schema.parse(JSON.parse(source))
    expect(kit.uid).toBe(firstUid('blueprint3D', kit.id))
    expect(writeContent(blueprint3D, kit)).toBe(source)
    expect(kits.find(({ id }) => id === kit.id)).toEqual(kit)
    const { id, snaps, parameters, body } = kit
    const raw = {
      id,
      snaps,
      parameters,
      body: JSON.parse(JSON.stringify(body, (key, value) => (key === 'id' ? undefined : value))),
    }
    const others = kits.filter((item) => item.id !== id)
    expect(compileBlueprint3D(kit, 2, {}, others)).toEqual(compileBlueprint3D(raw, 2, {}, others))
    expect(blueprintSchema3D.safeParse({ ...kit, format: 2 }).success).toBe(false)
  }
})

test('a nested kit reference survives import and points at the exact branch', () => {
  const raw = {
    id: 'arch',
    parameters: {},
    body: [{ kind: 'if', condition: 0, body: [], else: [{ kind: 'use', kit: 'pier-posts' }] }],
  }
  const entry = { id: raw.id, kind: 'blueprint3D', path: 'content/kits/arch.json' }
  const imported = contentValue(blueprint3D, raw)
  expect(checkFile(JSON.stringify(raw), entry, sceneKinds3D)).toEqual({ ok: true, value: imported })
  const files = new Map<string, Json>([[entry.path, JSON.parse(JSON.stringify(imported))]])
  const target = { kind: 'blueprint3D', id: 'pier-posts', path: ['body', 0, 'else', 0, 'kit'] }
  expect(referenceGraph(files, kinds).edges).toMatchObject([{ ...target, found: false }])
  files.set('content/kits/posts.json', JSON.parse(example('blueprint3D')))
  expect(referenceGraph(files, kinds).edges).toMatchObject([{ ...target, found: true }])
  expect(readContent(blueprint3D, { ...imported, body: [...imported.body, ...imported.body] }).ok).toBe(false)
  expect(readContent(blueprint3D, { ...raw, format: 1, kind: entry.kind }).ok).toBe(false)
})

test('a prop links its model and each material slot and checks its collider and sockets', () => {
  const prop = JSON.parse(example('prop3D'))
  const files = new Map<string, Json>([['lantern.json', prop]])
  expect(referenceGraph(files, kinds).edges).toMatchObject([
    { kind: 'model3D', id: 'lantern-frame', path: ['model'], found: false },
    { kind: 'material3D', id: 'brass', path: ['materials', 'handle'], found: false },
  ])
  expect(checkProject(files, kinds).map(({ path }) => path)).toEqual([['model'], ['materials', 'handle']])
  for (const change of [
    { collider: { shape: 'sphere', radius: 0 } },
    { sockets: [...prop.sockets, ...prop.sockets] },
    { sockets: [{ ...prop.sockets[0], rotation3D: { x: 0, y: 0, z: 0, w: 0 } }] },
  ])
    expect(readContent(sceneKinds3D.prop3D, { ...prop, ...change }).ok).toBe(false)
})

test('a sound needs an audio asset even when a content file has the same id', async () => {
  const sound = JSON.parse(example('sound'))
  const path = 'content/wind.json'
  const { kind, id, uid } = sound
  const entry = { kind, id, uid, path }
  const files = new Map<string, Json>([[path, { ...sound, file: id }]])
  expect(referenceGraph(files, kinds).edges).toMatchObject([{ kind, id, path: ['file'], found: false }])
  expect(checkProject(files, kinds)).toMatchObject([
    { path: ['file'], message: expect.stringContaining('sound asset') },
  ])
  const assets = [{ kind, id: sound.file, path: 'wind.wav', uid: firstUid(kind, sound.file) }]
  const listed = { ...manifest, content: [entry], assets }
  const load = (contents: unknown) =>
    loadGame(async (key) => (key === path ? example('sound') : JSON.stringify(contents)))
  expect((await load(listed)).ok).toBe(true)
  expect((await load({ ...listed, assets: [] })).ok).toBe(false)
  for (const change of [
    { gain: -1 },
    { pitchSpread: 0.6 },
    { distance: { near: 3, far: 3 } },
    { loop: { start: 2, end: 1 } },
    { file: undefined },
    { voice: {} },
    { source: {} },
  ])
    expect(readContent(kindOf('sound'), { ...sound, ...change }).ok).toBe(false)
})
