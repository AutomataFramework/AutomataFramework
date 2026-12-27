import { nodeFolder } from '../packages/tools/src/lib/node-folder.ts'
import { automataBase } from '../packages/base-figures/src/index.ts'
import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  coreKinds,
  canonicalize,
  contentValue,
  firstUid,
  projectKinds,
  readContent,
  referenceGraph,
  renameOps,
  resolvePalette,
  upgradeFiles,
  writeContent,
  type Json,
} from '@automataframework/core'
import { registrationOf } from '../packages/core/src/content-set/registry.ts'
import {
  appearanceKinds,
  defaultAppearance,
  validateAppearance,
  authorFigure,
} from '../packages/characters/src/author.ts'
import { contentKinds } from './lib/content-kinds.ts'
import { kindOf } from './lib/content-files.ts'

const fixture = (kind: string) => JSON.parse(readFileSync('docs/examples/' + kind + '.json', 'utf8'))
const kinds = ['baseFigureTemplate3D', 'outfit3D', 'hair3D', 'palette', 'pose3D', 'clip3D']
for (const name of kinds) {
  const kind = kindOf(name)
  test(name + ' upgrades once and writes the public example byte for byte', () => {
    const example = fixture(name)
    const { uid, id, ...rest } = structuredClone(example)
    const before = { ...rest, id, format: 1 }
    if (name === 'hair3D') delete before.pieces[0].id
    if (name === 'outfit3D') {
      delete before.garments[0].layer
      delete before.garments[0].trims[0].id
      for (const row of before.garments[0].panels[0].along) delete row.id
    }
    const path = 'content/' + name + '.json'
    const game = { 'automata.json': { format: 2, id: 'game', content: [{ kind: name, id, path }] }, [path]: before }
    const upgraded = upgradeFiles(game, contentKinds)
    expect(upgraded[path]).toEqual(example)
    expect(uid).toBe(firstUid(name, id))
    expect(upgradeFiles({ ...game, ...upgraded }, contentKinds)).toEqual({})
    expect(writeContent(kind, contentValue(kind, before))).toBe(writeContent(kind, { ...example, uid: undefined }))
    expect(readContent(kind, { ...example, format: kind.format + 1 }).ok).toBe(false)
  })
  test(name + ' editor schema', () => {
    const schema = registrationOf(name, kind).shape
    expect(schema).toBeDefined()
    expect(JSON.stringify(schema)).not.toContain('~standard')
    expect(JSON.parse(JSON.stringify(schema))).toMatchSnapshot()
  })
}

test('outfit layers upgrade in mask order and accept independent nonnegative ranks', () => {
  const kind = kindOf('outfit3D')
  const file = fixture('outfit3D')
  const { layer: _layer, ...first } = file.garments[0]
  const second = { ...first, id: 'spare', worn: false }
  const old = { ...file, format: 2, garments: [first, second] }
  expect(contentValue(kind, old)).toEqual({
    ...file,
    garments: [
      { ...first, layer: 1 },
      { ...second, layer: 2 },
    ],
  })
  for (const layer of [0, 10000, -1, 1.5, undefined]) {
    const result = readContent(kind, { ...file, garments: [{ ...first, layer }] })
    expect(result.ok).toBe(layer === 0 || layer === 10000)
  }
})

test('a words control edits plain texts and the words of each variant', () => {
  const schema = registrationOf('messages', coreKinds.messages).shape
  const note = { 'x-automata': { control: 'words' } }
  expect(schema).toMatchObject({
    additionalProperties: {
      ...note,
      anyOf: [note, { items: { properties: { match: { additionalProperties: note } } } }],
    },
  })
})

test('a joint needs at least one defined transform', () => {
  const pose = kindOf('pose3D').schema
  const head = { position3D: undefined, rotation3D: undefined, scale3D: undefined }
  expect(pose.safeParse({ ...fixture('pose3D'), joints: { head } }).success).toBe(false)
})

test('a clip links the model and keeps curves in the GLB', () => {
  const clip = fixture('clip3D')
  const files = new Map<string, Json>([['wave.json', clip]])
  expect(referenceGraph(files, projectKinds(contentKinds)).edges).toContainEqual(
    expect.objectContaining({ kind: 'model3D', id: 'keeper-body', path: ['source', 'model'], found: false }),
  )
  const kind = kindOf('clip3D')
  for (const change of [
    { curves: [] },
    { markers: [...clip.markers, ...clip.markers] },
    { framesPerSecond: 0 },
    { propertyTracks: [{ ...clip.propertyTracks[0], keys: clip.propertyTracks[0].keys.toReversed() }] },
  ])
    expect(readContent(kind, { ...clip, ...change }).ok).toBe(false)
  expect(readContent(kindOf('pose3D'), { ...fixture('pose3D'), joints: { head: { rotation3D: { x: 1 } } } }).ok).toBe(
    false,
  )
  expect(readContent(coreKinds.palette, { ...fixture('palette'), colours: ['red'] }).ok).toBe(false)
})

test('a 256-colour list works loose or in a palette file with the same order', () => {
  const colours = Array.from({ length: 256 }, (_, index) => '#' + index.toString(16).padStart(6, '0'))
  for (const input of [colours, { colours }, { ...fixture('palette'), colours }])
    expect(resolvePalette('sky.json', [], () => input)).toEqual(colours)
})

test('listed clothes and hair bake exactly like the inline recipe', async () => {
  const root = mkdtempSync(join(tmpdir(), 'wardrobe-'))
  try {
    const project = nodeFolder(root)
    const supplied = nodeFolder('packages/base-figures')
    const inline = defaultAppearance(automataBase[0].id)
    const garments = inline.outfit.map(({ layer: _layer, ...garment }) => garment)
    const outfit = { format: 2, id: 'coat', kind: 'outfit3D', garments }
    const hair = { format: 2, kind: 'hair3D', ...inline.hair }
    const recipe = { ...inline, outfit: outfit.id, hair: hair.id }
    const parts = [outfit, hair, fixture('palette')]
    const content = parts.map(({ id, kind }, index) => ({ id, kind, path: 'part-' + index + '.json' }))
    const files = new Map<string, Json>([
      ['automata.json', { content }],
      ['keeper.json', canonicalize(appearanceKinds.appearance3D, recipe)],
    ])
    for (const [index, { path }] of content.entries()) files.set(path, parts[index])
    for (const [path, value] of files) writeFileSync(join(root, path), JSON.stringify(value))
    const asFile = contentValue(appearanceKinds.appearance3D, recipe)
    expect(asFile).toMatchObject({ outfit: 'coat', hair: 'crest' })
    const withPalette = { ...recipe, colours: { palette: 'ink' } }
    files.set('keeper.json', canonicalize(appearanceKinds.appearance3D, withPalette))
    const edges = referenceGraph(files, projectKinds(contentKinds)).edges.filter((edge) => edge.file === 'keeper.json')
    expect(edges.map(({ kind, found }) => [kind, found]).toSorted()).toEqual([
      ['baseFigureTemplate3D', false],
      ['hair3D', true],
      ['outfit3D', true],
      ['palette', true],
    ])
    expect((await validateAppearance(withPalette, 'keeper.json', project)).ok).toBe(true)
    const checked = await validateAppearance(recipe, 'keeper.json', project)
    if (!checked.ok) throw Error(JSON.stringify(checked.problems))
    expect(checked.value).toEqual(inline)
    const original = await authorFigure(inline.base, inline, { project, supplied })
    const shared = await authorFigure(inline.base, asFile, { project, supplied })
    if (!original.ok || !shared.ok) throw Error('Could not bake both recipes')
    expect(Buffer.from(original.value.bytes).equals(shared.value.bytes)).toBe(true)
    writeFileSync(join(root, 'part-0.json'), JSON.stringify({ ...outfit, id: 'other' }))
    expect(await validateAppearance(recipe, 'keeper.json', project)).toMatchObject({
      ok: false,
      problems: [{ path: ['outfit'] }],
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}, 60000)

test('renaming a template changes the base picker value and keeps the recipe controls', () => {
  const template = fixture('baseFigureTemplate3D')
  const recipe = { ...fixture('appearance3D'), base: template.id }
  const content = [template, recipe].map(({ kind, id }) => ({ kind, id, path: 'content/' + id + '.json' }))
  const files = new Map<string, Json>([
    ['automata.json', { content }],
    [content[0]!.path, template],
    [content[1]!.path, recipe],
  ])
  const graph = referenceGraph(files, projectKinds(contentKinds))
  expect(graph.edges).toContainEqual({
    file: content[1]!.path,
    path: ['base'],
    id: template.id,
    kind: template.kind,
    found: true,
  })
  const plan = renameOps(files, graph, template.kind, template.id, 'scholar')
  if (!plan.ok) throw Error(plan.problems[0]!.message)
  expect(plan.value.filter((change) => change.file === content[1]!.path)).toEqual([
    { op: 'set', file: content[1]!.path, path: ['base'], from: template.id, to: 'scholar' },
  ])
  const shape = registrationOf('appearance3D', appearanceKinds.appearance3D).shape
  expect(shape).toMatchObject({
    properties: { base: { 'x-automata': { control: 'reference', reference: template.kind } } },
  })
})
