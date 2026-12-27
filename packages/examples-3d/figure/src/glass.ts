import type { Renderer } from '@automataframework/core'
import { drawFigure, registerFigure } from '@automataframework/3d'
import { compose } from '@automataframework/3d/scene'

const origin = { x: 0, y: 0, z: 0 }
const bind = compose(origin)
const pose = { matrices: [...bind] }
const ready = new WeakSet<Renderer>()

/** Turn around the two coloured discs to see which tint is in front. */
export function glass(renderer: Renderer) {
  if (!ready.has(renderer)) {
    const joint = {
      name: 'root',
      parent: -1,
      bind,
      inverseBind: bind,
      position3D: origin,
      rotation3D: { ...origin, w: 1 },
      scale3D: { x: 1, y: 1, z: 1 },
    }
    registerFigure(
      renderer,
      'glass',
      {
        kind: 'cloud',
        positions: new Float32Array([0, 0.97, 0.06, 0, 0.97, -0.06]),
        rotations: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1]),
        scales: new Float32Array(6).fill(0.24),
        colors: new Uint8Array([255, 76, 50, 39, 148, 255]),
        opacity: new Float32Array([0.6, 0.6]),
        joints: new Uint16Array(8),
        weights: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0]),
      },
      { joints: [joint] },
    )
    ready.add(renderer)
  }
  drawFigure(renderer, 'glass', pose, { owner: 4, shading: 'unlit' })
}
