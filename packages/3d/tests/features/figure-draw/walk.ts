import { clipLayer, poseFigure, compose, type Clip3D } from '../../../src/scene.ts'
import { rig, origin } from '../figure-live/parts.ts'
export const skeleton = { joints: ['left', 'right'].map((name) => Object.assign({}, rig.joints[0]!, { name })) }
const walk: Clip3D = {
  name: 'walk',
  seconds: 1,
  loop: true,
  tracks: [0, 1].map((joint) => ({
    joint,
    path: 'position3D',
    step: false,
    times: Float32Array.of(0, 0.5, 1),
    values: Float32Array.of(0, 0, 0, 0, joint ? 0.15 : -0.15, 0, 0, 0, 0),
  })),
}
export function stride(ticks: number) {
  const matrices: number[] = []
  const layer = clipLayer(new Map([[walk.name, walk]]), [{ clip: walk.name, ticks, speed: 1, loop: true, weight: 1 }])
  poseFigure(skeleton, [layer], compose(origin), matrices)
  return { matrices }
}
