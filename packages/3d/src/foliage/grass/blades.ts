import type { Geometry } from '../../geometry/batches.ts'

export function grassBlade(): Geometry {
  const vertices: number[] = []
  for (const side of [1, -1]) {
    const corner = (x: number, y: number, z: number) => {
      vertices.push(x, y, z, 0, 0.65, side * 0.76, 0, 0, 0.06 + y * 0.52, 0.23 + y * 0.95, 0.035 + y * 0.14)
    }
    corner(-0.026 * side, 0, 0)
    corner(0.026 * side, 0, 0)
    corner(-0.014 * side, 0.26, 0.025)
    corner(0.026 * side, 0, 0)
    corner(0.014 * side, 0.26, 0.025)
    corner(-0.014 * side, 0.26, 0.025)
    corner(-0.014 * side, 0.26, 0.025)
    corner(0.014 * side, 0.26, 0.025)
    corner(0.02, 0.43, 0.115)
  }
  return { vertices: new Float32Array(vertices), program: { pass: 'mesh' } }
}
