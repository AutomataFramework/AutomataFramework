import { authorPair } from './author-pair.ts'
import { files } from './files.ts'
import { expected, projectBytes, suppliedBytes } from './figure-input.ts'
import { fixtureRenderer } from '../../3d/tests/lib/renderer.ts'
import { figureList } from '../../3d/src/figure-draw/frame.ts'
import { drawing3D } from '../../3d/src/draw/draw.ts'
import { drawFigure, figureCloth, isFigureBatch } from '../../3d/src/index.ts'
import { compose } from '../../3d/src/scene.ts'
import { loadFigureDraws3D } from '../../3d/src/figure-draw/figures.ts'
import { manifest as baseManifest } from '../../3d/tests/lib/blockout/game.ts'
import { referenceBackend3D } from '../../3d/tests/lib/reference-backend.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSimulationHost } from '@automataframework/core'
import { bakeModel, packGlb } from '@automataframework/3d/bake'
import { authorFigure, appearance } from '../src/author.ts'

const recipePath = new URL('../../examples-3d/figure/public/content/keeper.json', import.meta.url)
const recipe = appearance(JSON.parse(readFileSync(recipePath, 'utf8')))
/** Both tests read this one model, because authoring it takes seconds. */
const authored = await authorFigure(recipe.base, recipe, files)

test('both supplied figures match the published bytes in memory', { timeout: 60000 }, async () => {
  const result = await authorPair(projectBytes, suppliedBytes)
  assert.deepEqual(result.hashes, expected)
  assert.deepEqual(result.lines, ['Authored watchman.', 'Authored keeper.'])
})

test('RST-88 a format 2 splat-only actor opens without fetching the source mesh', { timeout: 60000 }, async () => {
  assert.ok(authored.ok)
  const result = bakeModel('keeper.glb', authored.value.bytes, {
    count: 1000,
    seed: 1,
    density: { face: 4, hands: 3 },
    names: { names: 'humanoid' },
  })
  assert.ok(result.ok)
  const baked = result.value
  const own = createSimulationHost()
  const requests: string[] = []
  const figure = { format: 1, id: 'keeper', kind: 'figure3D', surface: 'splat', model: 'body' }
  const manifest = {
    ...baseManifest,
    content: [{ kind: figure.kind, id: figure.id, path: 'keeper.json' }],
    assets: [{ id: 'body', kind: 'model3D' as const, role: 'figure' as const, path: 'keeper.glb' }],
  }
  try {
    await loadFigureDraws3D(
      referenceBackend3D(),
      {
        manifest,
        read: async (path) => {
          requests.push(path)
          if (path === 'keeper.json') return new Blob([JSON.stringify(figure)])
          if (path === 'keeper.splat.glb') return new Blob([new Uint8Array(baked)])
          throw new Error(path)
        },
      },
      own,
    )
    assert.deepEqual(requests, ['keeper.json', 'keeper.splat.glb'])
    const renderer = fixtureRenderer(own)
    const frame = drawing3D(renderer, referenceBackend3D())
    frame.begin()
    const identity = compose({ x: 0, y: 0, z: 0 })
    drawFigure(renderer, 'keeper', { matrices: Array.from({ length: 63 }, () => [...identity]).flat() })
    const list = figureList(frame.list)(identity, () => {})
    assert.equal(figureCloth(list.solid.draws[0]!.geometry)?.colliders?.length, 13)
    assert.ok((figureCloth(list.solid.draws[0]!.geometry)?.hairColliders?.length ?? 0) > 2)
    assert.equal(list.late, undefined)
    assert.deepEqual(
      list.solid.draws.map((batch) => batch.geometry.program?.pass),
      ['splat'],
    )
  } finally {
    own.destroy()
  }
})

test('RST-108 draw a default outfit, hide a layer and swap a belt', { timeout: 60000 }, async () => {
  assert.ok(authored.ok)
  const bytes = Buffer.from(authored.value.bytes)
  const end = 20 + bytes.readUInt32LE(12)
  const json = JSON.parse(bytes.toString('utf8', 20, end))
  // The reference backend runs without browser image decoding.
  for (const material of json.materials) delete material.pbrMetallicRoughness.baseColorTexture
  const mesh = packGlb(json, bytes.subarray(end + 8))
  const own = createSimulationHost()
  const backend = referenceBackend3D()
  const figure = { format: 1, id: 'keeper', kind: 'figure3D', surface: 'mesh', model: 'body' }
  const manifest = {
    ...baseManifest,
    content: [{ kind: figure.kind, id: figure.id, path: 'keeper.json' }],
    assets: [{ id: 'body', kind: 'model3D' as const, role: 'figure' as const, path: 'keeper.glb' }],
  }
  try {
    await loadFigureDraws3D(
      backend,
      {
        manifest,
        read: async (path) => new Blob([path === 'keeper.json' ? JSON.stringify(figure) : new Uint8Array(mesh)]),
      },
      own,
    )
    const frame = drawing3D(fixtureRenderer(own), backend)
    const identity = compose({ x: 0, y: 0, z: 0 })
    const pose = { matrices: Array.from({ length: 63 }, () => Array.from(identity)).flat() }
    const layers = (layerMask?: number) => {
      frame.begin()
      drawFigure(fixtureRenderer(own), 'keeper', pose, layerMask === undefined ? {} : { layerMask })
      const list = figureList(frame.list)(identity, () => {})
      const hair = (layerMask ?? 0xffffffff) >>> 31 === 1
      assert.deepEqual(list.late?.map((group) => group.order) ?? [], hair ? [1, 2, 3, 4, 5] : [])
      return list.solid.draws.filter(isFigureBatch).map((draw) => draw.layer)
    }
    assert.deepEqual(layers(), [0, 1, 2, 3, 4, 5, 0])
    assert.deepEqual(layers(0x8000001f), [0, 1, 2, 3, 4, 0])
    assert.deepEqual(layers(0x8000005f), [0, 1, 2, 3, 4, 6, 0])
    // Taking off the jacket brings back the skin it hid.
    assert.deepEqual(layers(0xc000002f), [0, 1, 2, 3, 5, 30, 0])
    assert.deepEqual(layers(0), [])
  } finally {
    own.destroy()
  }
})
