import { drawing3D } from '../../3d/src/features/draw/draw.ts'
import { drawFigure3D, isFigureBatch3D } from '../../3d/src/index.ts'
import { compose3D } from '../../3d/src/scene.ts'
import { loadFigureDraws3D } from '../../3d/src/features/figures/figures.ts'
import { manifest as baseManifest } from '../../3d/tests/lib/blockout/game.ts'
import { referenceBackend3D } from '../../3d/tests/lib/reference-backend.ts'
import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createContext, provide, release } from '@automataframework/core'
import { bakeModel3D, packGlb3D } from '@automataframework/3d/bake'
import { authorFigure3D, appearance3D } from '../src/author.ts'

test('RST-88 a format 2 splat-only actor opens without fetching the source mesh', async () => {
  const recipePath = new URL('../../examples-3d/figure/public/content/keeper.json', import.meta.url)
  const recipe = appearance3D(JSON.parse(readFileSync(recipePath, 'utf8')))
  const authored = authorFigure3D(recipe.base, recipe)
  assert.ok(authored.ok)
  const result = bakeModel3D('keeper.glb', authored.value.bytes, {
    count: 1000,
    seed: 1,
    density: { face: 4, hands: 3 },
    names: { names: 'humanoid' },
  })
  assert.ok(result.ok)
  const baked = result.value
  const own = createContext()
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
  } finally {
    release(own)
  }
}, 60000)

test('RST-108 draw a default outfit, hide a layer and swap a belt', async () => {
  const recipePath = new URL('../../examples-3d/figure/public/content/keeper.json', import.meta.url)
  const recipe = appearance3D(JSON.parse(readFileSync(recipePath, 'utf8')))
  const authored = authorFigure3D(recipe.base, recipe)
  assert.ok(authored.ok)
  const bytes = Buffer.from(authored.value.bytes)
  const end = 20 + bytes.readUInt32LE(12)
  const json = JSON.parse(bytes.toString('utf8', 20, end))
  // The reference backend runs without browser image decoding.
  delete json.materials[0].pbrMetallicRoughness.baseColorTexture
  const mesh = packGlb3D(json, bytes.subarray(end + 8))
  const own = createContext()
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
    provide(own, () => {
      const frame = drawing3D(backend)
      const identity = compose3D({ x: 0, y: 0, z: 0 })
      const pose = { matrices: Array.from({ length: 63 }, () => Array.from(identity)).flat() }
      const layers = (layerMask?: number) => {
        frame.begin()
        drawFigure3D('keeper', pose, layerMask === undefined ? {} : { layerMask })
        return frame
          .list(identity, () => {})
          .solid.draws.filter(isFigureBatch3D)
          .map((draw) => draw.layer)
      }
      assert.deepEqual(layers(), [0, 1, 2, 3, 4, 5, 31])
      assert.deepEqual(layers(0x8000001f), [0, 1, 2, 3, 4, 31])
      assert.deepEqual(layers(0x8000005f), [0, 1, 2, 3, 4, 6, 31])
      // Taking off the jacket brings back the skin it hid.
      assert.deepEqual(layers(0xc000002f), [0, 1, 2, 3, 5, 30, 31])
      assert.deepEqual(layers(0), [])
    })
  } finally {
    release(own)
  }
}, 60000)
