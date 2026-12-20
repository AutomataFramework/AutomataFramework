import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, symlinkSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { main } from '../../../../tools/src/features/commands/registry.ts'
import { manifest } from '../../fixtures/blockout/game.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { meshSurface3D } from '../../../src/index.ts'
import { loadModels3D } from '../../../src/features/assets/load.ts'
import { glb, splatFile } from '../../lib/glb.ts'
for (const surface of ['mesh', 'splat'] as const)
  test('3D-26 missing ' + surface + ' at check and start', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'surface-'))
    try {
      const folder = join(cwd, 'public')
      mkdirSync(folder)
      const modules = join(cwd, 'node_modules/@automataframework')
      mkdirSync(modules, { recursive: true })
      symlinkSync(resolve(import.meta.dirname, '../../..'), join(modules, '3d'))
      const asset = { kind: 'model3D', id: 'statue', path: 'statue.glb', surface } as const
      const settings = { ...manifest, assets: [asset] }
      const bytes = surface === 'mesh' ? glb(splatFile()) : glb()
      writeFileSync(join(folder, asset.path), bytes)
      writeFileSync(join(folder, 'automata.json'), JSON.stringify(settings))
      const lines: string[] = []
      expect(await main(['check'], { cwd, env: {}, say: (line) => lines.push(line) })).toBe(1)
      const message =
        surface === 'mesh'
          ? 'statue.glb has no triangle mesh. Export triangles, or set "surface": "splat" for statue in automata.json.'
          : 'statue.glb has no splats in it. Bake it into splats, or set "surface": "mesh" for statue in automata.json.'
      expect(lines[0]).toContain(message)
      const backend = referenceBackend3D()
      await expect(
        loadModels3D(backend, meshSurface3D(backend), {
          manifest: settings,
          read: async () => new Blob([new Uint8Array(bytes)]),
        }),
      ).rejects.toThrow(message)
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })
