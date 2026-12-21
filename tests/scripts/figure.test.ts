import { test, expect } from 'bun:test'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { buildFigure, buildLooks, buildSectors } from '../../scripts/preview.ts'

test('RST-71 the figure example stands alone and ships only full rigs', async () => {
  const root = mkdtempSync(join(tmpdir(), 'figure-'))
  try {
    await buildFigure(join(root, 'figure'))
    await buildLooks(join(root, 'looks'))
    await buildSectors(join(root, 'sectors'))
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
          if (entry.name === 'shell.glb' && entry.parentPath.includes('/built/')) {
            expect(model.skins).toBeUndefined()
            expect(model.meshes.length).toBeGreaterThan(0)
            continue
          }
          expect(model.skins[0].joints.length).toBeGreaterThanOrEqual(63)
          models++
        }
      }
      expect(models).toBe(folder === root ? 12 : 0)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
