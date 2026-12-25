import { readFileSync } from 'node:fs'
import { look3D } from '../../../src/scene.ts'
import { contentValue, createSimulationHost } from '@automataframework/core'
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

test('each look cell replaces the shell cap and the device still limits the canvas', async () => {
  using own = createSimulationHost()
  const device = Object.getOwnPropertyDescriptor(globalThis, 'devicePixelRatio')
  Object.defineProperty(globalThis, 'devicePixelRatio', { value: 3, configurable: true })
  try {
    const pipeline = { ...shaderPipeline3D(plainLook3D), name: 'test', lighting: 'physical' }
    const stage = await fixtureStage(
      { looks: [pipeline], look: 'modern' },
      own,
    )({
      manifest,
      parent: {} as HTMLElement,
      canvas: { style: {} } as HTMLCanvasElement,
      pixelArt: false,
      read: async () => new Blob(),
    })
    stage.fit(320, 180)
    stage.limitPixelRatio(1)
    const levels = ['low', 'medium', 'high', 'ultra'] as const
    const file = readFileSync('packages/examples-3d/modern/public/content/modern.json', 'utf8')
    const { passes } = contentValue(look3D, JSON.parse(file))
    expect(levels.map((level) => passes[level].pixelRatio)).toEqual([1.5, 2, 2, 2.5])
    for (const cap of [1, 1.5, Infinity]) {
      stage.limitPixelRatio(cap)
      for (const level of levels) {
        stage.looks!.setQuality(level)
        expect(pipeline.targets().width).toBe(320 * Math.min(3, cap))
      }
    }
    stage.limitPixelRatio(1)
    stage.setLook({ passes })
    for (const level of levels) {
      stage.looks!.setQuality(level)
      expect(pipeline.targets().width).toBe(320 * passes[level].pixelRatio!)
    }
    stage.setLook({ lighting: 'missing' })
    expect(stage.look().lighting).toBe('missing')
    expect(stage.looks!.current()).toBe('test')
    stage.release()
  } finally {
    if (device) Object.defineProperty(globalThis, 'devicePixelRatio', device)
    else Reflect.deleteProperty(globalThis, 'devicePixelRatio')
  }
})
