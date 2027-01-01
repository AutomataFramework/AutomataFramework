import { shapes } from '../../src/draw/load/shapes.ts'
import type { FigureMesh } from '../../src/scene.ts'

export function recipeFigure(): FigureMesh {
  const capsule = shapes.capsule()
  const positions: number[] = []
  const normals: number[] = []
  function part(x: number, y: number, width: number, height: number) {
    for (let i = 0; i < capsule.length; i += 6) {
      positions.push(x + capsule[i]! * width, y + capsule[i + 1]! * height, capsule[i + 2]! * width)
      normals.push(capsule[i + 3]!, (capsule[i + 4]! * width) / height, capsule[i + 5]!)
    }
  }
  part(0, 0.12, 0.52, 0.4)
  part(0, 0.77, 0.42, 0.22)
  for (const side of [-1, 1]) {
    part(side * 0.38, 0.06, 0.18, 0.35)
    part(side * 0.14, -0.68, 0.23, 0.38)
  }
  const weights = new Float32Array((positions.length / 3) * 4)
  for (let i = 0; i < weights.length; i += 4) weights[i] = 1
  return {
    kind: 'mesh',
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    joints: new Uint16Array(weights.length),
    weights,
  }
}
