import { test, expect } from 'bun:test'
import { createAssetServer } from '@automataframework/core'
import { loadScene3D } from '../src/index.ts'
import clay from '../../../docs/examples/blue-clay.json' with { type: 'json' }

test('a missing colour map leaves the previous scene and shared model on screen', async () => {
  const files: Record<string, unknown> = {}
  for (const id of ['yard', 'hall'])
    files[id] = {
      format: 2,
      id,
      kind: 'scene3D',
      objects: [
        {
          id: 'gate',
          model: 'gate',
          components: { material3D: { material: id + '-paint' }, sound: { sound: 'bell' } },
        },
      ],
    }
  files['yard-paint'] = { ...clay, id: 'yard-paint', maps: { colour: 'wood' }, physical: { baked: 'light' } }
  files['hall-paint'] = { ...clay, id: 'hall-paint', maps: { colour: 'missing' } }
  const released: string[] = []
  const assets = createAssetServer({
    manifest: {
      assets: [
        ...Object.keys(files).map((id) => ({ id, kind: 'json', path: id + '.json' })),
        { id: 'gate', kind: 'model3D', path: 'gate.glb' },
      ],
    },
    read: async (path) => {
      if (path === 'missing') throw Error('missing texture')
      return new TextEncoder().encode(path.endsWith('.json') ? JSON.stringify(files[path.slice(0, -5)]) : path)
    },
  })
  assets.add({
    kind: 'model3D',
    extensions: ['glb'],
    read: async () => ({ name: 'gate' }),
    release: () => released.push('gate'),
  })
  try {
    let shown = await loadScene3D(assets, 'yard')
    await expect(
      loadScene3D(assets, 'hall').then((next) => {
        shown = next
      }),
    ).rejects.toThrow('missing texture')
    expect(shown.textures.wood).toEqual(new TextEncoder().encode('wood'))
    expect(shown.textures.light).toEqual(new TextEncoder().encode('light'))
    expect(shown.models.gate).toEqual({ name: 'gate' })
    expect(shown.sounds.bell).toEqual(new TextEncoder().encode('bell'))
    expect(released).toEqual([])
    shown.release()
    expect(released).toEqual(['gate'])
  } finally {
    assets.destroy()
  }
})
