import { fixtureStage } from '../../lib/stage.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { createContext, newState, provide, type Game } from '@automataframework/core'
import { camera3D, drawFigure3D, registerFigure3D, type Targets3D } from '@automataframework/3d'
import { compose3D } from '@automataframework/3d/scene'
import { manifest } from '../../lib/blockout/game.ts'
import { mesh, origin, pose, rig } from './parts.ts'
import { outfitPipeline } from './pipeline.ts'

const part = (layer: number, x: number) => ({
  ...mesh,
  layer,
  regions: new Uint8Array([0, layer, 255]),
  positions: mesh.positions.map((value, i) => (i % 3 ? value : value + x)),
})

function same(a: Targets3D, b: Targets3D, index: number) {
  return (
    a.owner[index] === b.owner[index] &&
    a.depth[index] === b.depth[index] &&
    [0, 1, 2, 3].every((channel) => a.colour[index * 4 + channel] === b.colour[index * 4 + channel])
  )
}
async function outfits() {
  const own = createContext()
  const tag = {}
  const { pipeline, batches } = outfitPipeline(tag)
  const stage = await provide(own, () =>
    fixtureStage({ looks: [pipeline] })({
      parent: document.body,
      pixelArt: false,
      manifest: { ...manifest, look3D: pipeline.name },
      read: async () => {
        throw Error('No assets expected.')
      },
    }),
  )
  provide(own, () => registerFigure3D('bird', [part(0, 0.7), part(1, 0), part(31, 1.4)], rig))
  let masks: number[] = []
  const game: Game<number> = {
    init: () => 0,
    update: (state) => state,
    draw() {
      camera3D(fixtureRenderer(), { position3D: { ...origin, z: 3 }, target3D: origin })
      for (const [index, layerMask] of masks.entries()) {
        const matrices = [...compose3D({ ...origin, y: -index })]
        drawFigure3D(fixtureRenderer(), 'bird', { matrices }, { layerMask, owner: 71 + index, tag })
      }
    },
  }
  const state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  async function draw(...selected: number[]) {
    masks = selected
    stage.draw(game, state)
    return { ...(await stage.readTargets3D()), draws: batches.slice() }
  }
  const high = 2 ** 31
  const full = await draw(high + 3)
  const left = await draw(3)
  const restored = await draw(high + 3)
  const right = await draw(high + 1)
  const first = await draw(2)
  const second = await draw(high)
  const pair = await draw(3, high + 1)
  const bottom = await draw(0, high + 1)
  const rejected = provide(own, () =>
    [-1, 2 ** 32, 1.5, NaN].map((layerMask) => {
      try {
        drawFigure3D(fixtureRenderer(), 'bird', pose, { layerMask })
        return false
      } catch (error) {
        return error instanceof RangeError
      }
    }),
  )
  const backend = stage.rendererName3D()
  stage.release()
  return {
    backend,
    rejected,
    full: full.draws,
    left: left.draws,
    pair: pair.draws,
    pixels: [first, second, bottom].map((frame) => frame.owner.filter(Boolean).length),
    hidden: full.owner.every((owner, i) => (second.owner[i] ? owner === 71 && !left.owner[i] : same(full, left, i))),
    restored: full.owner.every((_, i) => same(full, restored, i)),
    swapped: left.owner.every((owner, i) =>
      first.owner[i]
        ? owner === 71 && !right.owner[i]
        : second.owner[i]
          ? !owner && right.owner[i] === 71
          : same(left, right, i),
    ),
    together: pair.owner.every((owner, i) => owner === (left.owner[i] || bottom.owner[i])),
  }
}
Object.assign(window, { outfits })
export type Outfits = typeof outfits
