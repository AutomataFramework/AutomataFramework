import { expect, test } from 'bun:test'
import { loadGame, parseJson } from '@automataframework/core'
import { loadFigures3D, figureCheck3D, figureKinds3D, figureModelProblems3D } from '../../../src/scene.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { bendyFigure } from '../../fixtures/figures/bendy.ts'
import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb, splatFile } from '../../lib/glb.ts'

const entry = { kind: 'figure3D', id: 'bendy', path: 'content/bendy.json' }
const body = { kind: 'model3D' as const, id: 'body', path: 'body.glb' }
async function content() {
  const file = {
    ...bendyFigure,
    surface: 'splat',
    clips: [{ id: 'wave', name: 'wave', clip: 'Wave', model: 'shared' }],
  }
  const text = JSON.stringify(file, null, 2)
  const top = { ...manifest, assets: [body, { ...body, id: 'shared', path: 'shared.glb' }], content: [entry] }
  const loaded = checked(
    await loadGame(async (path) => (path === 'automata.json' ? JSON.stringify(top) : text), undefined, {
      kinds: figureKinds3D,
    }),
  )
  const parsed = parseJson(text)
  if (!parsed.ok) throw new Error('Invalid fixture')
  // Link checks annotate the file they read. Published content is frozen, so give them a copy.
  const bendyFile = { ...(loaded.files.bendy as object) }
  const files: Record<string, unknown> = { ...loaded.files, bendy: bendyFile }
  figureCheck3D.locate(bendyFile, parsed.lineOf)
  return { loaded: { ...loaded, files }, text }
}
test('FIG-16 each reference gives its own line and fix', async () => {
  const { loaded, text } = await content()
  expect(figureCheck3D.kind).toBe('figure3D')
  expect(figureCheck3D.problems(loaded)).toEqual([])
  loaded.manifest.assets = [{ ...body, kind: 'image' }]
  const lines = text.split('\n').flatMap((line, index) => (line.includes('"model"') ? [index + 1] : []))
  expect(figureCheck3D.problems(loaded)).toEqual(
    lines.map((line) => ({
      file: entry.path,
      line,
      message: expect.stringContaining('model3D'),
      fix: expect.stringContaining('automata.json'),
    })),
  )
})
test('a baked skin must map to the source rig', async () => {
  const { loaded } = await content()
  const { source, binary } = splatFile(undefined, false, false, true)
  const nodes = [{ mesh: 0, skin: 0 }, ...['a', 'b', 'c', 'd'].map((name) => ({ name }))]
  const baked = glb({ source: { ...source, nodes, skins: [{ joints: [1, 2, 3, 4] }] }, binary })
  const problems = figureModelProblems3D({
    ...loaded,
    readModelBytes: (path) => (path === 'body.splat.glb' ? baked : glb(bendy())),
  })
  expect(problems[0]?.file).toBe('body.splat.glb')
  expect(problems[0]?.message).toContain('rig lacks')
})
test('load reads shared clips once without decoding surfaces or opening baked files', async () => {
  const { loaded, text } = await content()
  const reads: string[] = []
  const baseModel = bendy()
  baseModel.source.animations = []
  const figures = checked(
    await loadFigures3D(loaded.manifest, async (path) => {
      reads.push(path)
      if (path === entry.path) return new TextEncoder().encode(text)
      return glb(path === 'body.glb' ? baseModel : bendy())
    }),
  )
  expect(reads.toSorted()).toEqual(['body.glb', entry.path, 'shared.glb'])
  expect(figures.get('bendy')?.clips.get('wave')).toMatchObject({ name: 'wave', loop: true, seconds: 1 })
})

test('FIG-17 reports a splat-only source once across figures and clips', async () => {
  const { loaded } = await content()
  loaded.manifest.content.push({ ...entry, id: 'other', path: 'content/other.json' })
  loaded.files.other = {
    ...bendyFigure,
    id: 'other',
    clips: [{ id: 'wave', name: 'wave', clip: 'Wave', model: 'body' }],
  }
  const problems = figureModelProblems3D({
    ...loaded,
    readModelBytes: (path) => (path === body.path ? glb(splatFile()) : glb(bendy())),
  })
  expect(problems).toEqual([expect.objectContaining({ file: body.path, message: 'body.glb has no triangle mesh.' })])
})

test('animation checks resolve modifier joints against the loaded figure', async () => {
  const { loaded } = await content()
  loaded.manifest.content = [...loaded.manifest.content, { kind: 'animation3D', id: 'gesture', path: 'gesture.json' }]
  loaded.files.gesture = {
    layers: [{ states: [{ clip: 'wave' }] }],
    modifiers: [{ id: 'follow', type: 'boneConstraint', joint: 'head', source: 'nose' }],
  }
  const problems = figureModelProblems3D({
    ...loaded,
    readModelBytes: (path) => (path.endsWith('.splat.glb') ? undefined : glb(bendy())),
  })
  expect(problems.map((problem) => problem.message)).toEqual([
    'Modifier "follow" names missing joint "nose" on figure "bendy".',
  ])
})
