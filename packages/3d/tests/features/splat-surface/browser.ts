import { run3D } from '../../../src/index.ts'
import { mixed, scene, type Choice } from './fixture.ts'
let stage: Awaited<ReturnType<typeof run3D<number>>> | undefined
function encode(data: Uint8Array | Uint16Array | Float32Array) {
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength).toBase64()
}
async function render(front: boolean, choice: Choice) {
  stage?.release()
  stage = await run3D(scene(front), { manifest: { ...mixed(choice), look3D: 'plain' } })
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
Object.assign(window, { renderMixed: render })
export type RenderMixed = typeof render
