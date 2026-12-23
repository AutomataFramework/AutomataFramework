import { fixtureRenderer } from '../../lib/renderer.ts'
import { createSimulationHost, setMotion } from '@automataframework/core'
import { projection3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { fadePass3D } from '../../../src/stage/pass.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { draw, room } from './scene.ts'
export function reference(fade: number, motion: 0 | 1 | 2 = 0) {
  using own = createSimulationHost()
  setMotion(motion, own)
  const backend = referenceBackend3D()
  backend.resize(...room.size)
  const renderer = fixtureRenderer(own)
  const frame = drawing3D(renderer, backend)
  frame.begin()
  draw(renderer, fade)
  fadePass3D(
    backend,
    frame.render(projection3D(frame.drawing.shot, room.size, { left: 0, top: 0, right: 320, bottom: 240 }), () => {}),
  )
  return backend.readTargets()
}
