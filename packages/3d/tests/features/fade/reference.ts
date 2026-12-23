import { fixtureRenderer } from '../../lib/renderer.ts'
import { provide, createContext, setMotion } from '@automataframework/core'
import { projection3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { fadePass3D } from '../../../src/stage/pass.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { draw, room } from './scene.ts'
export function reference(fade: number, motion: 0 | 1 | 2 = 0) {
  return provide(createContext(), () => {
    setMotion(motion)
    const backend = referenceBackend3D()
    backend.resize(...room.size)
    const frame = drawing3D(fixtureRenderer(), backend)
    frame.begin()
    draw(fade)
    fadePass3D(
      backend,
      frame.render(projection3D(frame.drawing.shot, room.size, { left: 0, top: 0, right: 320, bottom: 240 }), () => {}),
    )
    return backend.readTargets()
  })
}
