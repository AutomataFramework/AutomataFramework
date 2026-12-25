import { recordPageExtensions } from '../../../../../tests/lib/three-extensions.ts'
import { fixtureStage } from '../../lib/stage.ts'
import { allocation } from './allocation.ts'
import { createSimulationHost, newState, hashState } from '@automataframework/core'
import { type FrameTargets3D } from '../../../src/index.ts'
import { settings } from '../figures/game.ts'
import { referenceLook } from '../../lib/reference-looks.ts'
import { game, owners } from './scene.ts'

async function exercise() {
  recordPageExtensions()
  const native = await allocation()
  const own = createSimulationHost()
  const order: string[] = []
  let active: FrameTargets3D
  const open = fixtureStage(
    {
      hooks: {
        postSolid(targets) {
          active = targets
          order.push('solid')
        },
        beforePresent(targets) {
          if (targets !== active) throw new Error('Changed targets')
          order.push('present')
        },
      },
    },
    own,
  )
  const stage = await open({
    parent: document.body,
    manifest: settings,
    pixelArt: false,
    read: async (path) => (await fetch(path)).blob(),
  })
  const state = newState(game, { players: 1, seed: 1 }, own)
  const hash = hashState(state)
  const copy = document.createElement('canvas')
  copy.width = 320
  copy.height = 180
  const context = copy.getContext('2d')!
  async function draw(plain: boolean) {
    stage.draw(game, state)
    context.drawImage(stage.canvas, 0, 0)
    const pixels = context.getImageData(0, 0, 320, 180).data
    const targets = await stage.readTargets3D()
    const expected = referenceLook(targets, plain, 0.5, 12)
    return {
      matching: pixels.every((value, index) => value === expected[index]),
      owners: owners(targets.owner),
      format: [active.colour, active.depth, active.owner],
      hash: hashState(state),
      point: stage.project3D({ x: 0.5, y: 1, z: 0 }),
      pixel: Array.from(pixels.slice(0, 4)),
    }
  }
  const initial = await draw(false)
  stage.look('plain')
  const pending = stage.canvas.style.imageRendering
  const plain = await draw(true)
  stage.look('automata')
  const restored = await draw(false)
  stage.release()
  return {
    native,
    extensions: [...(Reflect.get(window, 'askedExtensions') as Set<string>)],
    initial,
    plain,
    restored,
    pending,
    order,
    hash,
    backend: stage.rendererName(),
  }
}
Object.assign(window, { exercise })
export type Exercise = typeof exercise
