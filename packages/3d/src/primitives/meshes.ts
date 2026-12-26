import { shapes3D } from '../draw/shapes.ts'

export type TriangleMesh3D = { positions: ArrayLike<number>; indices: ArrayLike<number> }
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
export function createMeshBox3D(width = 1, height = 1, depth = 1) {
  return primitive(shapes3D.box(), width, height, depth)
}
export function createMeshPlane3D(width = 1, depth = 1) {
  return primitive(shapes3D.plane(), width, 1, depth)
}
export function createMeshCapsule3D(radius = 0.5, length = 1) {
  const data = shapes3D.capsule()
  for (let index = 1; index < data.length; index += 6) {
    const sign = Math.sign(data[index]!)
    data[index] = (data[index]! - sign / 2) * 2 * radius + (sign * length) / 2
  }
  return primitive(data, 2 * radius, 1, 2 * radius)
}
export function createMeshSphere3D(radius = 0.5) {
  return createMeshCapsule3D(radius, 0)
}
export function createMeshCylinder3D(radius = 0.5, height = 1, sides = 32) {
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
export function createMeshHeightmap3D(rows: readonly (readonly number[])[], spacing = 1) {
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
