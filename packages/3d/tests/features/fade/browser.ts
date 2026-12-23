import { fixtureStage } from '../../lib/stage.ts'
import { createContext, provide, newState } from '@automataframework/core'

import { draw, room } from './scene.ts'
const encode = (array: Uint8Array | Uint16Array | Float32Array) => new Uint8Array(array.buffer).toBase64()
async function start() {
  const own = createContext()
  const canvas = document.createElement('canvas')
  document.body.append(canvas)
  const stage = await provide(own, () =>
    fixtureStage()({
      canvas,
      parent: document.body,
      manifest: room,
      pixelArt: false,
      read: async () => (await fetch('/piece.glb')).blob(),
    }),
  )
  stage.fit(...room.size)

  async function render(weight: number | null, splats: boolean) {
    const game = {
      init: () => 0,
      update: <State>(state: State) => state,
      draw: () => draw(weight ?? undefined, splats),
    }
    stage.draw(
      game,
      provide(own, () => newState(game, { players: 1, seed: 1 })),
    )
    const copy = document.createElement('canvas')
    copy.width = canvas.width
    copy.height = canvas.height
    const context = copy.getContext('2d')!
    context.drawImage(canvas, 0, 0)
    const pixels = context.getImageData(0, 0, copy.width, copy.height).data
    const { colour, owner, depth, width, height } = await stage.readTargets3D()
    return {
      backend: stage.rendererName3D(),
      width,
      height,
      colour: encode(colour),
      owner: encode(owner),
      depth: encode(depth),
      pixels: encode(new Uint8Array(pixels.buffer)),
    }
  }
  Object.assign(window, { render })
  return render
}
void start()
export type RenderFade = Awaited<ReturnType<typeof start>>
