import { compose3D, type Rig3D, type FigureMesh3D, type FigureCloud3D } from '../../../src/scene.ts'
export const origin = { x: 0, y: 0, z: 0 }
const bind = compose3D(origin)
export const pose = { matrices: [...bind] }
export const rig: Rig3D = {
  joints: [
    {
      name: 'root',
      parent: -1,
      bind,
      inverseBind: bind,
      position3D: origin,
      rotation3D: { ...origin, w: 1 },
      scale3D: { x: 1, y: 1, z: 1 },
    },
  ],
}
export const mesh: FigureMesh3D = {
  kind: 'mesh',
  positions: new Float32Array([-1, 0.1, 0, -0.4, 0.1, 0, -0.7, 0.7, 0]),
  indices: new Uint32Array([0, 1, 2]),
  normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
  joints: new Uint16Array(12),
  weights: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
}
export const cloud: FigureCloud3D = {
  kind: 'cloud',
  positions: new Float32Array([-0.7, -0.4, 0]),
  rotations: new Float32Array([0, 0, 0.6, 0.8]),
  scales: new Float32Array([0.15, 0.2, 0.02]),
  opacity: new Float32Array([0.96]),
  colors: new Uint8Array([255, 90, 80, 255]),
  joints: new Uint16Array(4),
  weights: new Float32Array([1, 0, 0, 0]),
}
export const move = (part: FigureMesh3D | FigureCloud3D) =>
  part.positions.map((value, index) => (index % 3 === 0 ? -value : value))
