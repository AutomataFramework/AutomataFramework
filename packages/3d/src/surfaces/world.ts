import { figureOffset } from '../shaders/shared/layout.ts'
import { multiply3D, type Matrix4 } from '../geometry/matrix.ts'
// Parent scales and child rotations can shear a mesh. Transform its normals by the inverse transpose.
export function worldUniforms(world: Matrix4, projection: Matrix4, uniforms: Matrix4) {
  multiply3D(projection, world, uniforms)
  const normal = uniforms.subarray(figureOffset.normals, figureOffset.tint)
  for (let column = 0; column < 3; column++) {
    const a = ((column + 1) % 3) * 4,
      b = ((column + 2) % 3) * 4
    for (let row = 0; row < 3; row++) {
      const first = (row + 1) % 3,
        second = (row + 2) % 3
      normal[column * 4 + row] = world[a + first]! * world[b + second]! - world[a + second]! * world[b + first]!
    }
  }
  const determinant = world[0]! * normal[0]! + world[1]! * normal[1]! + world[2]! * normal[2]!
  for (let index = 0; index < 12; index++) normal[index] = normal[index]! / determinant
}
