import { createSimulationHost } from '@automataframework/core'
import { fixtureStage } from '../../lib/stage.ts'
import { shaderPipeline3D } from '../../../src/stage/pipeline.ts'
import { type FramePipeline3D } from '../../../src/stage/pipeline.ts'
import { plainLook3D } from '../../../src/look/plain.ts'
import { expect, mock, test } from 'bun:test'
import { newState } from '@automataframework/core'

import { blockout, manifest } from '../../lib/blockout/game.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'

mock.module('../../../src/stage/open.ts', () => ({ openBackend3D: referenceBackend3D }))

async function render(looks: FramePipeline3D[]) {
  using own = createSimulationHost()
  const stage = await fixtureStage(
    { looks },
    own,
  )({
    manifest: { ...manifest, look3D: 'plain' },
    parent: {} as HTMLElement,
    canvas: { style: {} } as HTMLCanvasElement,
    pixelArt: false,
    read: async () => new Blob(),
  })
  const game = blockout()
  stage.draw(game, newState(game, { players: 1, seed: 1 }, own))
  const targets = await stage.readTargets3D()
  stage.release()
  return targets
}

test('a game can wrap Plain without changing what the built-in look draws', async () => {
  const plain = shaderPipeline3D(plainLook3D)
  const draw = mock(plain.draw)
  const original = await render([])
  expect(original.owner).toContain(5)
  expect(await render([{ ...plain, draw }])).toEqual(original)
  expect(draw).toHaveBeenCalledTimes(1)
})
