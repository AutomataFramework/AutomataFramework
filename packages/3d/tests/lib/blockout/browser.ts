import type { Surface } from '../../../src/stage/stage.ts'
import { playFixture } from '../play.ts'
import { compareLooks } from '../../features/shaders/shaders-page.ts'
import { blockout, manifest } from './game.ts'
import { compare, reference } from '../../lib/fixture.ts'

async function start(offset = 0) {
  const stage = await playFixture(blockout(false, offset), { manifest: { ...manifest, look3D: 'plain' } })
  stage.limitPixelRatio(1)
  stage.fit(...manifest.size)
  stage.drawNow()
  return stage
}
async function check(renderer: string) {
  const stage = window['__automata3D']
  const { owner } = (stage as typeof stage & Surface).views
  const { device } = owner.renderer.backend as { device?: GPUDevice }
  const name = device ? owner.gpu.name : renderer
  const hardware = !device?.adapterInfo.isFallbackAdapter && !/swiftshader|llvmpipe|software/i.test(name)
  const expected = await reference(false, hardware)
  return compare(await stage.readTargets3D(), expected)
}
async function roundTrip() {
  const colour = Uint8Array.from({ length: 24 }, (_, index) => index * 11)
  const {
    plain,
    owner,
    depth,
    colour: read,
  } = await compareLooks(
    navigator.gpu ? 'webgpu' : 'webgl2',
    {
      width: 3,
      height: 2,
      colour,
      owner: new Uint16Array([1, 255, 256, 3444, 65535, 0]),
      depth: new Float32Array([0, 0.1, 0.25, 0.5, 0.9, 1]),
    },
    0.1,
    400,
  )
  return { owner, depth, colour: read, pixels: plain }
}
declare global {
  interface Window {
    __automata3D: Awaited<ReturnType<typeof start>>
    blockout: { start: typeof start; check: typeof check; roundTrip: typeof roundTrip }
  }
}
window.blockout = { start, check, roundTrip }
