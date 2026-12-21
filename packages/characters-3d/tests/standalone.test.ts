import { loadFigureDraws3D } from '../../3d/src/features/figures/figures.ts'
import { manifest as baseManifest } from '../../3d/tests/lib/blockout/game.ts'
import { referenceBackend3D } from '../../3d/tests/lib/reference-backend.ts'
import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createContext, release } from '@automataframework/core'
import { bakeModel3D } from '@automataframework/3d/bake'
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
