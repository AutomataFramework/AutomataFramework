import { playFixture } from '../play.ts'
import { plainLook3D } from '../../../src/look/plain.ts'

import { openBackend3D } from '../../../src/gpu.ts'
import { program3D } from '../../../src/look/look.ts'

import { blockout, manifest } from './game.ts'
import { compare, reference } from '../../lib/fixture.ts'

async function start(offset = 0) {
  const stage = await playFixture(blockout(false, offset), { manifest: { ...manifest, look3D: 'plain' } })
  stage.limitPixelRatio(1)
  stage.fit(...manifest.size)
  stage.drawNow()
  return stage
}
async function check() {
  const expected = await reference()
  return compare(await window['__automata3D'].readTargets3D(), expected)
}
async function roundTrip() {
  const backend = await openBackend3D(document.createElement('canvas'))
  backend.resize(1, 1)
  const colour = Uint8Array.from({ length: 24 }, (_, index) => index * 11)
  backend.writeTargets({
    width: 3,
    height: 2,
    colour,
    owner: new Uint16Array([1, 255, 256, 3444, 65535, 0]),
    depth: new Float32Array([0, 0.1, 0.25, 0.5, 0.9, 1]),
  })
  backend.drawLook(backend.createProgram(program3D(plainLook3D)), { near: 0.1, far: 400 })
  const pixels = await backend.readFrame()
  const targets = await backend.readTargets()
  backend.release()
  return { owner: [...targets.owner], depth: [...targets.depth], colour: [...targets.colour], pixels: [...pixels] }
}
declare global {
  interface Window {
    __automata3D: Awaited<ReturnType<typeof start>>
    blockout: { start: typeof start; check: typeof check; roundTrip: typeof roundTrip }
  }
}
window.blockout = { start, check, roundTrip }
