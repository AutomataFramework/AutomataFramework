import { fixtureRenderer } from '../../lib/renderer.ts'
import { newState, hostOf, type SimulationHost, createSimulationHost, type Manifest } from '@automataframework/core'
import { clear3D, camera3D, drawModel3D, drawBox3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { projection3D } from '../../../src/scene.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
export type Choice = 'mesh' | 'splat' | 'default'
export function mixed(choice: Choice): Manifest {
  return {
    ...manifest,
    assets: [
      { kind: 'model3D', id: 'crate', path: 'dual.glb', role: 'piece' },
      {
        kind: 'model3D',
        id: 'statue',
        path: 'dual.glb',
        role: 'figure',
        ...(choice === 'default' ? {} : { surface: choice }),
      },
    ],
  }
}
function crate(own: SimulationHost, front: boolean) {
  const z = front ? 1 : -1
  drawModel3D(fixtureRenderer(own), 'crate', { position3D: { x: -0.75, y: -0.48, z }, owner: 41, color: '#a35426' })
  function board(x: number, y: number, width: number, height: number, angle = 0) {
    drawBox3D(fixtureRenderer(own), {
      position3D: { x: x - 0.75, y: y - 0.48, z: z + 0.03 },
      scale3D: { x: width, y: height, z: 0.05 },
      rotation3D: { x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) },
      owner: 41,
      color: '#ffbc66',
    })
  }
  for (const side of [-0.91, 0.91]) {
    board(side, 0, 0.18, 2)
    board(0, side, 2, 0.18)
  }
  board(0, 0, 2.45, 0.18, Math.PI / 4)
}
const statue = (own: SimulationHost) =>
  drawModel3D(fixtureRenderer(own), 'statue', { position3D: { x: 0.48, y: 0, z: 0 }, owner: 82 })
export function scene(front: boolean, reverse = false) {
  return {
    init: () => 0,
    update: <State>(state: State) => state,
    draw(state: object) {
      const own = hostOf(state)
      clear3D(fixtureRenderer(own), '#233248')
      camera3D(fixtureRenderer(own), {
        position3D: { x: 0, y: 0, z: 5 },
        target3D: { x: 0, y: 0, z: 0 },
        near: 1,
        far: 10,
      })
      if (reverse) statue(own)
      crate(own, front)
      if (!reverse) statue(own)
    },
  }
}
export async function reference(front: boolean, reverse: boolean, choice: Choice, read: () => Promise<Blob>) {
  const own = createSimulationHost(),
    backend = referenceBackend3D()
  backend.resize(320, 180)
  const frame = drawing3D(fixtureRenderer(own), backend)
  await frame.load({ manifest: mixed(choice), read })
  frame.begin()
  scene(front, reverse).draw(newState(scene(front, reverse), { players: 1, seed: 1 }, own))
  frame.render(projection3D(frame.drawing.shot, manifest.size, { left: 0, top: 0, right: 320, bottom: 180 }), () => {})
  return backend.readTargets()
}
