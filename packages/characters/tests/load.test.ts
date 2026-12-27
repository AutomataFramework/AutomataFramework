import { test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { automataBase } from '@automataframework/base-figures'
import { files as figureFiles } from './files.ts'
import { createAssetServer } from '@automataframework/core'
import { defaultAppearance } from '../src/recipe/schema.ts'
import { loadCharacter } from '../src/index.ts'

test('one character loads its rig, clips, separate outfit, hair and sockets', async () => {
  const base = join(import.meta.dir, '../../base-figures')
  const { id, content, asset } = automataBase[0]
  const appearance = defaultAppearance(id)
  const files: Record<string, unknown> = {
    hero: { figure: id, appearance: 'keeper', sockets: 'pack' },
    [id]: JSON.parse(readFileSync(join(base, content.path), 'utf8')),
    keeper: { ...appearance, outfit: 'coat', hair: 'locks' },
    coat: { format: 2, kind: 'outfit3D', id: 'coat', garments: appearance.outfit },
    locks: { format: 2, kind: 'hair3D', ...appearance.hair },
    pack: {
      format: 1,
      id: 'pack',
      kind: 'prop3D',
      model: asset.id,
      sockets: [{ id: 'handle', position3D: { x: 0, y: 1, z: 0 } }],
    },
  }
  const assets = createAssetServer({
    manifest: { assets: Object.keys(files).map((key) => ({ id: key, path: key + '.json', kind: 'json' })) },
    read: async (path) =>
      path === asset.id
        ? figureFiles.supplied.read(asset.path)
        : new TextEncoder().encode(JSON.stringify(files[path.slice(0, -5)])),
  })
  try {
    const hero = await loadCharacter(assets, 'hero')
    expect(hero.figure.rig.joints.length).toBeGreaterThan(1)
    expect(hero.clips).toBe(hero.figure.clips)
    expect(hero.appearance).toEqual(appearance)
    expect(hero.sockets[0]!.id).toBe('handle')
    hero.release()
  } finally {
    assets.destroy()
  }
})
