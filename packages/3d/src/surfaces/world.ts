import { figureOffset } from '../shaders/shared/layout.ts'
import { multiply, type Matrix4 } from '../geometry/matrix.ts'
// Parent scales and child rotations can shear a mesh. Transform its normals by the inverse transpose.
export function worldUniforms(world: Matrix4, projection: Matrix4, uniforms: Matrix4) {
  multiply(projection, world, uniforms)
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

// Draw the far side of a pane before the near side. Other surfaces keep their usual culling.
export const paneSides = (pane: boolean) => (pane ? (['front', 'back'] as const) : (['none'] as const))

// Centre and inverse half-extents in metre UVs for one pane or luminous panel.
export function paneRegion3D(uv: Float32Array) {
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity
  for (let i = 0; i < uv.length; i += 2) {
    left = Math.min(left, uv[i]!)
    right = Math.max(right, uv[i]!)
    bottom = Math.min(bottom, uv[i + 1]!)
    top = Math.max(top, uv[i + 1]!)
  }
  if (!uv.length || right === left || top === bottom) return [0, 0, 0, 0]
  return [(left + right) / 2, (bottom + top) / 2, 2 / (right - left), 2 / (top - bottom)]
}
