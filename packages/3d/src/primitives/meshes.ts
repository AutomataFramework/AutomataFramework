import { shapes } from '../draw/load/shapes.ts'

/** Defines triangles by indexing a shared position buffer. */
export type TriangleMesh = { positions: ArrayLike<number>; indices: ArrayLike<number> }
function mesh() {
  const positions: number[] = [],
    indices: number[] = []
  function quad(first: number, second: number, third: number, fourth: number) {
    indices.push(first, second, third, first, third, fourth)
  }
  return { positions, indices, quad }
}
function primitive(data: Float32Array, width: number, height: number, depth: number) {
  const { positions, indices } = mesh()
  for (let index = 0; index < data.length; index += 6) {
    indices.push(indices.length)
    positions.push(data[index]! * width, data[index + 1]! * height, data[index + 2]! * depth)
  }
  return { positions, indices }
}
/** Build a box of triangles centred at the origin.
 * @param width - Extent along x.
 * @param height - Extent along y.
 * @param depth - Extent along z.
 * @example `createMeshBox(1, 2, 1)`
 */
export function createMeshBox(width = 1, height = 1, depth = 1) {
  return primitive(shapes.box(), width, height, depth)
}
/** Build a flat mesh in the horizontal plane.
 * @param width - Extent along x.
 * @param depth - Extent along z.
 * @example `createMeshPlane(4, 4)`
 */
export function createMeshPlane(width = 1, depth = 1) {
  return primitive(shapes.plane(), width, 1, depth)
}
/** Build an upright capsule with a hemisphere at each end.
 * @param radius - Radius of each end.
 * @param length - Length of the straight section.
 * @example `createMeshCapsule(0.5, 1)`
 */
export function createMeshCapsule(radius = 0.5, length = 1) {
  const data = shapes.capsule()
  for (let index = 1; index < data.length; index += 6) {
    const sign = Math.sign(data[index]!)
    data[index] = (data[index]! - sign / 2) * 2 * radius + (sign * length) / 2
  }
  return primitive(data, 2 * radius, 1, 2 * radius)
}
/** Build a sphere of triangles centred at the origin.
 * @param radius - Distance from the centre to the surface.
 * @example `createMeshSphere(2)`
 */
export function createMeshSphere(radius = 0.5) {
  return createMeshCapsule(radius, 0)
}
/** Build an upright cylinder with flat caps.
 * @param radius - Radius of the caps.
 * @param height - Distance between caps.
 * @param sides - Number of faces around the rim, at least three.
 * @example `createMeshCylinder(1, 2)`
 */
export function createMeshCylinder(radius = 0.5, height = 1, sides = 32) {
  if (!Number.isInteger(sides) || sides < 3) throw RangeError('Give the cylinder at least three sides.')
  const { positions, indices, quad } = mesh()
  positions.push(0, -height / 2, 0, 0, height / 2, 0)
  for (let side = 0; side < sides; side++) {
    const angle = (2 * Math.PI * side) / sides,
      x = radius * Math.cos(angle),
      z = radius * Math.sin(angle)
    positions.push(x, -height / 2, z, x, height / 2, z)
    const start = 2 + side * 2,
      end = 2 + ((side + 1) % sides) * 2
    quad(start, start + 1, end + 1, end)
    indices.push(0, start, end, 1, end + 1, start + 1)
  }
  return { positions, indices }
}
/** Join a grid of heights into a triangle mesh.
 * @param rows - Heights along x in successive z rows, at least two rows and two columns.
 * @param spacing - Horizontal distance between samples.
 * @example `createMeshHeightmap([[0, 1], [1, 0]])`
 */
export function createMeshHeightmap(rows: readonly (readonly number[])[], spacing = 1) {
  const { positions, indices, quad } = mesh()
  const width = rows[0]?.length ?? 0
  if (width < 2 || rows.length < 2) throw RangeError('Give the heightmap at least two rows and columns.')
  for (const [z, row] of rows.entries()) {
    if (row.length !== width) throw RangeError('Give each row the same width.')
    for (const [x, height] of row.entries()) {
      const end = positions.length / 3
      positions.push(x * spacing, height, z * spacing)
      if (x && z) quad(end - width - 1, end - 1, end, end - width)
    }
  }
  return { positions, indices }
}
