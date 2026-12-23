import { hostOf } from '@automataframework/core'
import { playFixture } from '../../lib/play.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { camera3D, drawModel3D } from '../../../src/index.ts'
import { mixed, scene, type Choice } from './fixture.ts'
let stage: Awaited<ReturnType<typeof playFixture<number>>> | undefined
function encode(data: Uint8Array | Uint16Array | Float32Array) {
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength).toBase64()
}
async function render(front: boolean, choice: Choice) {
  stage?.release()
  stage = await playFixture(scene(front), { manifest: { ...mixed(choice), look3D: 'plain' } })
  stage.pause()
  stage.limitPixelRatio(1)
  stage.fit(320, 180)
  stage.drawNow()
  const { depth, colour, owner } = await stage.readTargets3D()
  return {
    backend: stage.rendererName3D(),
    depth: encode(depth),
    colour: encode(colour),
    owner: encode(owner),
  }
}
async function footprint() {
  stage?.release()
  const position3D = { x: 0, y: 0, z: -0.10048 }
  const game = scene(false)
  game.draw = (state) => {
    const own = hostOf(state)
    camera3D(fixtureRenderer(own), { position3D: { x: 0, y: 0, z: 0 }, target3D: { x: 0, y: 0, z: -1 }, near: 0.1 })
    drawModel3D(fixtureRenderer(own), 'statue', { position3D, owner: 82 })
  }
  const probe = await playFixture(game, { manifest: { ...mixed('splat'), look3D: 'plain' } })
  probe.pause()
  probe.limitPixelRatio(1)
  probe.fit(320, 180)
  async function count(x: number, z: number) {
    Object.assign(position3D, { x, z })
    probe.drawNow()
    const { owner } = await probe.readTargets3D()
    return owner.filter((id) => id === 82).length / owner.length
  }
  try {
    return {
      near: await count(0, -0.10048),
      behind: await count(0, 0.5),
      outside: await count(0.24, -0.2),
      close: await count(0, -0.13),
    }
  } finally {
    probe.release()
  }
}
Object.assign(window, { renderMixed: render, footprint })
export type Footprint = typeof footprint
export type RenderMixed = typeof render
