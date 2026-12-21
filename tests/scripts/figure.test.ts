import { test, expect } from 'bun:test'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { buildFigure } from '../../scripts/preview.ts'

test('RST-71 the figure example stands alone and ships only full rigs', async () => {
  const root = mkdtempSync(join(tmpdir(), 'figure-'))
  try {
    await buildFigure(root)
    const source = join(import.meta.dirname, '../../packages/examples-3d')
    for (const folder of [source, root]) {
      let models = 0
      for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile() || entry.parentPath.split('/').includes('node_modules')) continue
        const data = readFileSync(join(entry.parentPath, entry.name))
        expect(entry.name).not.toMatch(/bendy/i)
        expect(/bendy|(?:from\s*|import\s*\(?\s*)['"][^'"]*\/tests\//i.test(data.toString())).toBe(false)
        if (entry.name.endsWith('.glb')) {
          const model = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
          if (
            folder === source &&
            entry.parentPath.endsWith('/props/public/built/public/models/quay') &&
            entry.name === 'model.glb'
          ) {
            expect(model.skins).toBeUndefined()
            expect(model.images[0].mimeType).toBe('image/png')
            expect(model.meshes[0].primitives[0].attributes.POSITION).toBe(0)
            continue
          }
          if (
            folder === source &&
            ['shell.glb', 'anatomy.glb'].includes(entry.name) &&
            entry.parentPath.includes('/public/built/')
          ) {
            expect(model.skins).toBeUndefined()
            expect(model.meshes.length).toBeGreaterThan(0)
            if (entry.name === 'anatomy.glb') {
              expect(model.extras.instances.length).toBeGreaterThan(0)
              expect(model.meshes[0].primitives[0].attributes.TEXCOORD_1).toBeUndefined()
            }
            continue
          }
          expect(model.skins[0].joints.length).toBeGreaterThanOrEqual(63)
          models++
        }
      }
      expect(models).toBe(folder === root ? 4 : 0)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
