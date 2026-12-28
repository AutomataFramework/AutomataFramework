import { srgbToLinear } from '@automataframework/core'
import type { Geometry } from '../../geometry/batches.ts'

export function area(vertices: Float32Array, start: number) {
  const square = (i: number) => vertices[i]! ** 2 + vertices[i + 1]! ** 2 + vertices[i + 2]! ** 2
  const a = square(start + 3),
    b = square(start + 6),
    c = square(start + 9)
  return Math.PI * Math.sqrt(Math.max(a * b, a * c, b * c))
}

// Each rotation diagonalises a symmetric pair and turns the corresponding basis vectors with it.
function axes(matrix: number[], vertices: Float32Array, start: number) {
  const basis = [1, 0, 0, 0, 1, 0, 0, 0, 1]
  function rotate(p: number, q: number) {
    const off = matrix[3 * p + q]!
    if (!off) return
    const theta = (matrix[4 * q]! - matrix[4 * p]!) / (2 * off)
    const tangent = (theta < 0 ? -1 : 1) / (Math.abs(theta) + Math.sqrt(1 + theta * theta))
    const cosine = 1 / Math.sqrt(1 + tangent * tangent)
    const sine = tangent * cosine
    matrix[4 * p]! -= tangent * off
    matrix[4 * q]! += tangent * off
    matrix[3 * p + q] = matrix[3 * q + p] = 0
    function turn(values: number[], row: number) {
      const a = values[row + p]!,
        b = values[row + q]!
      values[row + p] = cosine * a - sine * b
      values[row + q] = sine * a + cosine * b
    }
    const other = 3 - p - q
    turn(matrix, 3 * other)
    matrix[3 * p + other] = matrix[3 * other + p]!
    matrix[3 * q + other] = matrix[3 * other + q]!
    for (let row = 0; row < 9; row += 3) turn(basis, row)
  }
  for (let sweep = 0; sweep < 8; sweep++) {
    rotate(0, 1)
    rotate(0, 2)
    rotate(1, 2)
  }
  // A cyclic permutation keeps the basis right-handed and the shortest axis first.
  const smallest = Math.min(matrix[0]!, matrix[4]!, matrix[8]!)
  const first = smallest === matrix[0] ? 0 : smallest === matrix[4] ? 1 : 2
  for (let axis = 0; axis < 3; axis++) {
    const column = (first + axis) % 3
    const scale = Math.sqrt(Math.max(0, matrix[4 * column]!))
    for (let i = 0; i < 3; i++) vertices[start + 3 + 3 * axis + i] = basis[3 * i + column]! * scale
  }
}

function mergeSkin(source: Float32Array, indices: number[], masses: number[], target: Float32Array, offset: number) {
  const joints = new Uint32Array(source.buffer, source.byteOffset, source.length)
  const totals = new Map<number, number>()
  for (const [index, point] of indices.entries()) {
    for (let slot = point * 8; slot < point * 8 + 4; slot++) {
      const joint = joints[slot]!
      const weight = masses[index]! * source[slot + 4]!
      if (weight) totals.set(joint, (totals.get(joint) ?? 0) + weight)
    }
  }
  const top = [...totals].toSorted((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4)
  const sum = top.reduce((total, entry) => total + entry[1], 0)
  const result = new Uint32Array(target.buffer, target.byteOffset, target.length)
  for (const [index, [joint, weight]] of top.entries()) {
    result[offset + index] = joint
    target[offset + 4 + index] = weight / sum
  }
}

export function mergeCell(source: Geometry, indices: number[], target: Geometry, index: number) {
  const input = source.vertices,
    output = target.vertices
  const start = index * 16
  const masses = indices.map((point) => input[point * 16 + 15]! * area(input, point * 16))
  const total = masses.reduce((sum, mass) => sum + mass, 0)
  const primary = indices[0]!
  if (indices.length === 1 || !total) {
    output.set(input.subarray(primary * 16, primary * 16 + 16), start)
    if (source.skin) target.skin!.set(source.skin.subarray(primary * 8, primary * 8 + 8), index * 8)
    return primary
  }
  const mean = [0, 0, 0],
    colour = [0, 0, 0]
  for (const [i, point] of indices.entries()) {
    const weight = masses[i]! / total
    for (let axis = 0; axis < 3; axis++) {
      mean[axis]! += weight * input[point * 16 + axis]!
      colour[axis]! += weight * srgbToLinear(input[point * 16 + 12 + axis]!)
    }
  }
  output.set(mean, start)
  output.set(
    colour.map((value) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055)),
    start + 12,
  )
  const covariance = Array<number>(9).fill(0)
  for (const [i, point] of indices.entries()) {
    const offset = point * 16
    for (let row = 0; row < 3; row++)
      for (let column = row; column < 3; column++) {
        let value = (input[offset + row]! - mean[row]!) * (input[offset + column]! - mean[column]!)
        for (let axis = offset + 3; axis < offset + 12; axis += 3) value += input[axis + row]! * input[axis + column]!
        covariance[column * 3 + row] = covariance[row * 3 + column]! += (masses[i]! / total) * value
      }
  }
  axes(covariance, output, start)
  output[start + 15] = Math.min(1, total / area(output, start))
  if (source.skin) mergeSkin(source.skin, indices, masses, target.skin!, index * 8)
  return indices[masses.reduce((best, weight, i) => (weight > masses[best]! ? i : best), 0)]!
}
