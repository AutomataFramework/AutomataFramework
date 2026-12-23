import { test, expect } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { drawFrame, gameFromPlan, openRenderer, engineFor } from '../../packages/core/src/index.ts'
import { modernLook3D, modernTier3D } from '../../packages/3d/src/modern.ts'
import { vintageLook3D } from '../../packages/3d/src/vintage.ts'
import { loadYard } from '../../packages/sample-3d/tests/fixtures/figure.ts'
import { prepareYard } from './yard.ts'
import { referenceBackend3D } from '../../packages/3d/tests/lib/reference-backend.ts'
import { clips3D, pose3D, rig3D } from '../../packages/3d/src/scene.ts'
import { drawing3D } from '../../packages/3d/src/draw/draw.ts'
import { commands3D } from '../../packages/3d/src/draw/commands.ts'
import { loadFigureDraws3D } from '../../packages/3d/src/figure-draw/figures.ts'
import { record, replay } from './recording.ts'

test('RST-46 Lantern Yard hashes every tick independently of the selected look', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'yard-'))
  try {
    prepareYard(folder)
    const read = (path: string) => readFile(join(folder, path))
    const { own, content, game: definition } = await loadYard(read)
    // Exercise the game's prepare systems without decoding browser textures or opening a GPU.
    const builder = engineFor({ ...definition, modules: definition.modules!.filter((entry) => entry.name !== '3d') })
    const { plan } = await builder.shared(commands3D).traits(rig3D, pose3D, clips3D).build({ content: null })
    try {
      const renderer = await openRenderer(plan, { host: own, parent: {} as HTMLElement })
      const backend = referenceBackend3D()
      const drawing = drawing3D(renderer, backend)
      await loadFigureDraws3D(
        backend,
        {
          manifest: content.manifest,
          read: async (path) => new Blob([new Uint8Array(await read(path))]),
        },
        own,
      )
      const game = gameFromPlan(definition, plan, renderer)
      const { play, hashes } = record(game, own)
      const looks = [modernLook3D(), vintageLook3D()]
      const frames = new Set<string>()
      const runs = replay(game, own, play, (state, name, tier) => {
        const look = looks.find((candidate) => candidate.name === name)!
        frames.add(look.name + '-' + modernTier3D(tier, true))
        drawing.drawing.quality = tier
        drawing.begin()
        drawFrame(game, state)
        expect(drawing.drawing.count).toBeGreaterThan(0)
      })
      expect([...frames]).toEqual(['vintage-low', 'modern-low', 'modern-medium', 'modern-high'])
      for (const run of runs) expect(run).toEqual(hashes)
    } finally {
      plan.destroy()
      own.destroy()
    }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}, 30000)
