import { expect, test } from 'bun:test'
import { readFileSync, mkdtempSync, mkdirSync, symlinkSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { main } from '../../../../tools/src/features/commands/registry.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { meshSurface3D } from '../../../src/index.ts'
import { loadModels3D } from '../../../src/features/assets/load.ts'
import { crate, glb, splatFile } from '../../lib/glb.ts'
for (const surface of ['mesh', 'splat'] as const)
  test('3D-26 missing ' + surface + ' at check and start', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'surface-'))
    try {
      const folder = join(cwd, 'public')
      mkdirSync(folder)
      const modules = join(cwd, 'node_modules/@automataframework')
      mkdirSync(modules, { recursive: true })
      symlinkSync(resolve(import.meta.dirname, '../../..'), join(modules, '3d'), 'junction')
      const asset = { kind: 'model3D', id: 'statue', path: 'statue.glb', surface } as const
      const settings = { ...manifest, assets: [asset] }
      const statue = crate()
      for (const part of statue.source.meshes[0]!.primitives) Reflect.deleteProperty(part, 'material')
      const bytes = surface === 'mesh' ? glb(splatFile()) : glb(statue)
      writeFileSync(join(folder, asset.path), bytes)
      writeFileSync(join(folder, 'automata.json'), JSON.stringify(settings))
      const lines: string[] = []
      expect(await main(['check'], { cwd, env: {}, say: (line) => lines.push(line) })).toBe(1)
      const message =
        surface === 'mesh'
          ? 'statue.glb has no triangle mesh. Export triangles, or set "surface": "splat" for statue in automata.json.'
          : 'statue.splat.glb is not there. Run `automata bake`.'
      expect(lines[0]).toContain(message)
      const backend = referenceBackend3D()
      await expect(
        loadModels3D(backend, meshSurface3D(backend), {
          manifest: settings,
          read: async (path) => {
            if (path !== asset.path) throw new Error('missing')
            return new Blob([new Uint8Array(bytes)])
          },
        }),
      ).rejects.toThrow(
        surface === 'mesh'
          ? message
          : 'statue.glb has no splats in it. Run `automata bake`, or set "surface": "mesh" for statue in automata.json.',
      )
      if (surface === 'splat') {
        const io = { cwd, env: {}, say: (line: string) => lines.push(line) }
        expect(await main(['bake', 'statue'], io), lines.join('\n')).toBe(0)
        expect(lines.at(-1)).toBe('Baked statue: 20,000 splats into statue.splat.glb.')
        const loaded = await loadModels3D(backend, meshSurface3D(backend), {
          manifest: settings,
          read: async (path) => new Blob([new Uint8Array(readFileSync(join(folder, path)))]),
        })
        expect(loaded.get('statue')?.splat).toHaveLength(1)
        expect(loaded.get('statue')?.mesh).toHaveLength(2)
        lines.length = 0
        await main(['check'], io)
        expect(lines.join('\n')).not.toContain('statue.splat.glb')
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })
