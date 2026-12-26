import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import {
  applyTransaction,
  canonicalFiles,
  canonicalize,
  checkFile,
  checkProject,
  contentValue,
  coreKinds,
  testStateKind,
  firstUid,
  loadGame,
  newAudioBusLayout,
  projectKinds,
  readContent,
  referenceGraph,
  renameOps,
  repairOps,
  upgradeFiles,
  writeContent,
  type Json,
} from '@automataframework/core'
import { blueprint3D, sceneKinds3D } from '@automataframework/3d/scene'
import { blueprintSchema3D, compileBlueprint3D, kitLibrary3D } from '@automataframework/build-3d'
import { registrationOf } from '../packages/core/src/content-set/registry.ts'
import {
  audioBusLayout,
  contentKinds,
  animationKinds,
  figureKinds3D,
  sequenceKind,
  directorKind,
  missionKind,
  musicKind,
  scheduleKind,
} from './lib/content-kinds.ts'
import { kindOf, text } from './lib/content-files.ts'

const example = (name: string) => text('docs/examples/' + name + '.json')
test('the public sequence keeps stable step ids and exposes its editor fields', () => {
  const source = example('sequence')
  const value = contentValue(sequenceKind, JSON.parse(source))
  expect(writeContent(sequenceKind, value)).toBe(source)
  const shape = registrationOf('sequence', sequenceKind).shape
  expect(shape?.properties?.holdControls).toMatchSnapshot()
  expect(value.steps.map((step) => step.id)).toEqual(['cross', 'safe', 'arrival'])
})
for (const definition of [
  audioBusLayout,
  directorKind,
  missionKind,
  musicKind,
  scheduleKind,
  coreKinds.worldState,
  testStateKind,
  ...animationKinds,
]) {
  test(definition.name + ' keeps its public example and editor fields', () => {
    const source = example(definition.name)
    const value = contentValue(kindOf(definition.name), JSON.parse(source))
    expect(writeContent(definition, value)).toBe(source)
    const shape = registrationOf(definition.name, definition).shape
    expect(Object.keys(shape?.properties ?? {})).toMatchSnapshot()
  })
}
test('blend states refer to local spaces and their points refer to clip files', () => {
  const files = new Map<string, Json>(
    ['animation3D', 'clip3D', 'nod'].map((name) => [name + '.json', JSON.parse(example(name))]),
  )
  const refs = referenceGraph(files, projectKinds(contentKinds)).edges.filter(
    (edge) => edge.file === 'animation3D.json',
  )
  expect(refs.map((edge) => [edge.id, edge.found])).toEqual([
    ['wave', true],
    ['nod', true],
    ['wave', true],
  ])
})
test('timed music and both sound sources round-trip through the editor', () => {
  for (const name of ['music-tempo', 'sound-stems', 'sound-interactive']) {
    const source = example(name)
    const file = JSON.parse(source)
    const kind = kindOf(file.kind)
    expect(file.uid).toBe(firstUid(file.kind, file.id))
    expect(writeContent(kind, contentValue(kind, file))).toBe(source)
  }
})
test('a new audio layout uses the public routing and saved slider keys', () => {
  const layout = newAudioBusLayout()
  const uid = firstUid(layout.kind, layout.id)
  expect(writeContent(audioBusLayout, { ...layout, uid })).toBe(example('audioBusLayout'))
})
const kinds = projectKinds(contentKinds)
test('a mission links its sequence and a director links its parent phases', () => {
  const files = new Map<string, Json>(
    ['director', 'mission', 'sequence'].map((name) => ['content/' + name + '.json', JSON.parse(example(name))]),
  )
  expect(referenceGraph(files, kinds).edges).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: 'sequence', id: 'bridge', found: true }),
      expect.objectContaining({ kind: 'phase', id: 'journey', found: true }),
    ]),
  )
})
const manifest = {
  format: 2,
  id: 'game',
  name: 'Harbour',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  assets: [],
}

for (const name of ['prop3D', 'sound', 'blueprint3D', 'prefab3D']) {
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
    const entry = { id, kind: 'blueprint3D', path: blueprint3D.path.replace('{id}', id) }
    const files = { 'automata.json': { ...manifest, content: [entry] }, [entry.path]: raw }
    const upgraded = upgradeFiles(files, contentKinds)[entry.path]
    expect(readContent(blueprint3D, upgraded)).toEqual({ ok: true, value: kit })
    expect(compileBlueprint3D(kit, 2, {}, others)).toEqual(compileBlueprint3D(raw, 2, {}, others))
    expect(blueprintSchema3D.safeParse({ ...kit, format: 2 }).success).toBe(false)
  }
})

for (const raw of [
  { body: 'corrupt' },
  { id: 'rail', body: 'text' },
  { id: 'rail', parameters: null, body: [] },
  { id: 'rail', parameters: [], body: [] },
  { id: 'rail', parameters: {}, body: 'text' },
  { id: 42, parameters: {}, body: [] },
]) {
  test('a malformed record keeps its missing blueprint envelope errors: ' + JSON.stringify(raw), () => {
    const entry = { id: 'rail', kind: 'blueprint3D', path: 'content/kits/rail.json' }
    const read = readContent(blueprint3D, raw)
    const checked = checkFile(JSON.stringify(raw), entry, sceneKinds3D)
    if (read.ok || checked.ok) throw Error('Accepted a malformed kit')
    expect(read.problems.map(({ path }) => path)).toEqual(expect.arrayContaining([['format'], ['kind']]))
    expect(checked.problems.map(({ message }) => message)).toEqual(
      expect.arrayContaining(['"format" is missing.', '"kind" is missing.']),
    )
    const files = { 'automata.json': { ...manifest, content: [entry] }, [entry.path]: raw }
    expect(upgradeFiles(files, contentKinds)[entry.path]).toBeUndefined()
  })
}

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

test('figure3D socket editor schema and canonical hand grip', () => {
  const kind = figureKinds3D.figure3D
  const shape = registrationOf('figure3D', kind).shape
  expect(shape?.properties?.sockets).toMatchSnapshot()
  const source = example('figure3D')
  const figure = contentValue(kind, JSON.parse(source))
  expect(writeContent(kind, figure)).toBe(source)
  const [grip] = figure.sockets!
  expect(grip?.joint).toBe('handRight')
  for (const sockets of [[grip, grip], [{ ...grip, rotation3D: { x: 0, y: 0, z: 0, w: 0 } }], [{ ...grip, joint: '' }]])
    expect(readContent(kind, { ...figure, sockets }).ok).toBe(false)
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

function soundProject(id: string, asset: string) {
  const sound = JSON.parse(example('sound'))
  const path = 'content/harbour-wind.json'
  const content = [{ kind: 'sound', id: sound.id, uid: sound.uid, path }]
  const assets = [{ kind: 'sound', id: asset, uid: firstUid('sound', 'recording'), path: 'wind.wav' }]
  const game = canonicalize(coreKinds.manifest, { ...manifest, uid: firstUid('manifest', 'game'), content, assets })
  return new Map<string, Json>([
    ['automata.json', game],
    [path, { ...sound, id, file: asset }],
  ])
}

function applySoundEdit(files: Map<string, Json>, plan: ReturnType<typeof renameOps>) {
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const edit = { id: 'edit', author: 'test', label: 'Rename sound', base: 0, ops: plan.value }
  const result = applyTransaction(files, edit, kinds)
  if (!result.ok) throw Error(JSON.stringify(result.conflicts))
  expect(checkProject(result.files, kinds)).toEqual([])
  return result.files
}

test('repairing a hand-renamed sound leaves the recording at the old id', () => {
  const files = soundProject('gale', 'harbour-wind')
  const after = applySoundEdit(files, repairOps(files, referenceGraph(files, kinds)))
  expect(after.get('content/gale.json')).toMatchObject({ id: 'gale', file: 'harbour-wind' })
})

for (const asset of ['harbour-wind', 'sea-breeze']) {
  test('renaming the recording ' + asset + ' updates the sound file and keeps its id', () => {
    const files = soundProject('harbour-wind', asset)
    const after = applySoundEdit(files, renameOps(files, referenceGraph(files, kinds), 'sound', asset, 'gust'))
    expect(after.get('content/harbour-wind.json')).toMatchObject({ id: 'harbour-wind', file: 'gust' })
    expect(after.get('automata.json')).toMatchObject({ assets: [{ id: 'gust' }] })
  })
}

test('renaming a sound with a distinct recording moves only the content file', () => {
  const files = soundProject('harbour-wind', 'sea-breeze')
  const after = applySoundEdit(files, renameOps(files, referenceGraph(files, kinds), 'sound', 'harbour-wind', 'gale'))
  expect(after.get('content/gale.json')).toMatchObject({ id: 'gale', file: 'sea-breeze' })
})

test('a content rename leaves an unresolved recording reference alone', () => {
  const files = soundProject('harbour-wind', 'harbour-wind')
  files.delete('automata.json')
  const plan = renameOps(files, referenceGraph(files, kinds), 'sound', 'harbour-wind', 'gale')
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  expect(plan.value).not.toContainEqual(expect.objectContaining({ path: ['file'] }))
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

test('a sound takes exactly one recording or voice and a voice needs no asset', () => {
  const { voice, ...base } = JSON.parse(example('sound-voice'))
  const { id } = base
  const file = 'recording'
  const path = 'content/' + id + '.json'
  const sound = kindOf('sound')
  const value = canonicalize(sound, { ...base, voice })
  const files = new Map<string, Json>([[path, value]])
  expect(checkProject(files, kinds)).toEqual([])
  expect(referenceGraph(files, kinds).edges).toEqual([])
  expect(JSON.parse(writeContent(sound, value))).toEqual({ ...base, voice })
  for (const fields of [
    {},
    { file, voice },
    { voice: { ...voice, wave: 'other' } },
    { voice: { ...voice, seconds: { ...voice.seconds, hold: -1 } } },
  ]) {
    files.set(path, { ...base, ...fields })
    expect(checkProject(files, kinds).length).toBeGreaterThan(0)
    expect(readContent(sound, { ...base, ...fields }).ok).toBe(false)
  }
})

test('a shared schedule is a file reference while an inline timetable stays local', () => {
  const brain = {
    kind: 'brain',
    id: 'guard',
    format: 2,
    near: { steps: 1, stepSize: 2 },
    dayTicks: 24,
    wants: [{ id: 'work', score: 1, tree: { id: 'idle', type: 'wait', ticks: 5 } }],
  }
  const files = new Map<string, Json>([['content/watch.json', JSON.parse(example('schedule'))]])
  files.set('content/guard.json', { ...brain, schedule: 'watch' })
  expect(referenceGraph(files, kinds).edges).toMatchObject([
    { kind: 'schedule', id: 'watch', found: true, path: ['schedule'] },
  ])
  files.set('content/guard.json', { ...brain, schedule: [{ id: 'day', from: 0, want: 'work' }] })
  expect(referenceGraph(files, kinds).edges).toEqual([])
})
