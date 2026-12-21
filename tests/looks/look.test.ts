import { test, expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { provide, release, drawFrame } from '../../packages/core/src/index.ts'
import { modernLook3D, modernTier3D } from '../../packages/modern-3d/src/index.ts'
import { vintageLook3D } from '../../packages/vintage-3d/src/index.ts'
import { loadYard } from '../../packages/sample-3d/tests/fixtures/figure.ts'
import { prepareYard } from './yard.ts'
import { referenceBackend3D } from '../../packages/3d/tests/lib/reference-backend.ts'
import { drawing3D } from '../../packages/3d/src/features/draw/draw.ts'
import { loadFigureDraws3D } from '../../packages/3d/src/features/figures/figures.ts'
import { record, replay } from './recording.ts'

test('RST-46 Lantern Yard hashes every tick independently of the selected look', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'yard-'))
  try {
    prepareYard(folder)
    const read = (path: string) => readFile(join(folder, path))
    const { own, content, game } = await loadYard(read)
    try {
      const backend = referenceBackend3D()
      const drawing = provide(own, () => drawing3D(backend))
      const options = {
        manifest: content.manifest,
        read: async (path: string) => new Blob([new Uint8Array(await read(path))]),
      }
      await loadFigureDraws3D(backend, options, own)
      provide(own, () => {
        const { play, hashes } = record(game)
        const looks = [modernLook3D(), vintageLook3D()]
        const frames = new Set<string>()
        const runs = replay(game, play, (state, name, tier) => {
          const look = looks.find((candidate) => candidate.name === name)!
          frames.add(look.name + '-' + modernTier3D(tier, true))
          drawing.drawing.quality = tier
          drawing.begin()
          drawFrame(game, state)
        })
        expect([...frames]).toEqual(['vintage-low', 'modern-low', 'modern-medium', 'modern-high'])
        for (const run of runs) expect(run).toEqual(hashes)
      })
    } finally {
      release(own)
    }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}, 30000)
