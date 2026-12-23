import { fixtureStage } from '../../lib/stage.ts'
import { plainLook3D } from '../../../src/look/plain.ts'
import { type FixtureStage as Stage3D } from '../../lib/stage.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { createContext, provide, newState } from '@automataframework/core'
import { light3D, drawBox3D, automataLook3D } from '../../../src/index.ts'
import { openBackend3D } from '../../../src/gpu.ts'
import { program3D } from '../../../src/look/look.ts'
import { mixed, scene } from '../splat-surface/fixture.ts'
import { samples } from '../../lib/reference-looks.ts'

async function compare() {
  const backend = await openBackend3D(document.createElement('canvas'))
  const source = samples()
  backend.writeTargets(source)
  const targets = await backend.readTargets()
  const frame = { near: 1, far: 10, width: source.width, height: source.height }

  async function check(look: typeof plainLook3D) {
    backend.drawLook(backend.createProgram(program3D(look)), { ...frame, values: look.uniforms?.(frame) })
    return Array.from(await backend.readFrame())
  }
  const frames = [await check(plainLook3D), await check(automataLook3D)]
  backend.release()
  return { frames, depth: [...targets.depth], owner: [...targets.owner], colour: [...targets.colour] }
}
let stage: Stage3D | undefined
async function render(name: string | undefined, front: boolean, width: number, height: number, matching = false) {
  stage?.release()
  const own = createContext()
  const manifest = { ...mixed('splat'), ...(name ? { look3D: name } : {}) }
  const open = fixtureStage({ looks: [{ ...plainLook3D, name: 'test-look' }] })
  stage = await provide(own, () =>
    open({ manifest, parent: document.body, pixelArt: false, read: async (path) => (await fetch(path)).blob() }),
  )
  stage.limitPixelRatio(1)
  stage.fit(width, height)
  const game = scene(front)
  if (matching) {
    const draw = game.draw
    game.draw = () => {
      draw()
      light3D(fixtureRenderer(), { ambient: 1, sunDirection3D: { x: 0, y: 1, z: 0 } })
      drawBox3D(fixtureRenderer(), { position3D: { x: -2, y: 0, z: 0 }, color: '#38c7b9', owner: 98 })
    }
  }
  stage.draw(
    game,
    provide(own, () => newState(game, { players: 1, seed: 1 })),
  )
  const { canvas } = stage
  const copy = document.createElement('canvas')
  copy.width = canvas.width
  copy.height = canvas.height
  const context = copy.getContext('2d')!
  context.drawImage(canvas, 0, 0)
  const bytes = context.getImageData(0, 0, canvas.width, canvas.height).data
  const targets = await stage.readTargets3D()
  return {
    backend: stage.rendererName(),
    width: canvas.width,
    height: canvas.height,
    css: canvas.getBoundingClientRect().width,
    ratio: devicePixelRatio,
    pixels: new Uint8Array(bytes.buffer).toBase64(),
    colour: targets.colour.toBase64(),
    depth: new Uint8Array(targets.depth.buffer).toBase64(),
    owner: new Uint8Array(targets.owner.buffer).toBase64(),
  }
}
export const looks = { compare, render }
Object.assign(window, { looks })
