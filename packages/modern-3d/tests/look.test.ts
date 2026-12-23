import { test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { modernLook3D } from '../src/index.ts'
import { bundle } from '../../../tests/lib/bundle.ts'

test('RST-45 single-look games never bundle the other renderer', async () => {
  await Promise.all(
    ['vintage', 'modern', 'plain'].map(async (name) => {
      const other = name === 'modern' ? 'vintage' : 'modern'
      const pack = name === 'plain' ? '3d' : name + '-3d'
      const root = join(import.meta.dir, '../../' + pack + '/src')
      for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: root }))
        expect(readFileSync(join(root, file), 'utf8'), file).not.toContain(other + '-3d')
      const modules: string[] = []
      await bundle('game.ts', undefined, [
        {
          name: 'single-look',
          resolveId: (id) => (id === 'game.ts' ? id : null),
          load: (id) =>
            id === 'game.ts'
              ? `import { ${name}Look3D } from '@automataframework/${pack}'
        import { openStage3D } from '@automataframework/3d'
        export const open = openStage3D({ looks: [${name}Look3D${name === 'plain' ? '' : '()'}] })`
              : null,
          generateBundle(_, output) {
            for (const item of Object.values(output))
              if (item.type === 'chunk')
                modules.push(...Object.keys(item.modules).map((path) => path.replaceAll('\\', '/')))
          },
        },
      ])
      expect(modules.some((path) => path.includes('/' + pack + '/'))).toBe(true)
      if (name === 'plain')
        expect(modules.filter((path) => /grade-shaders|vintage-3d|modern-3d/.test(path))).toEqual([])
      expect(modules.filter((path) => path.includes('/' + other + '-3d/'))).toEqual([])
    }),
  )
})

test('Modern loads region maps on stage preparation unless the game supplies its own', async () => {
  const lightField = {
    hash: new Uint8Array(32),
    sunKeys: ['day'],
    positions3D: [],
    coefficients: new Float32Array(),
    sky: new Uint8Array(),
    bentNormals: new Int8Array(),
    lightmaps: { hall: new Uint8Array(12) },
  }
  const scene = { meshes: [] }
  const look = modernLook3D({ lightField, bakedMeshes: new Map() })
  expect(look.id).toBe('modern')
  await look.prepare(scene)
  await expect(look.update({ bakedMeshes: undefined })).rejects.toThrow('Invalid RGBM PNG')
  await look.update({ bakedMeshes: new Map() })
})
