import { srgbToLinear } from '@automataframework/core'
import { jointLimit } from '../../geometry/rows.ts'
import type { Geometry } from '../../geometry/batches.ts'

function square(vertices: Float32Array, i: number) {
  return vertices[i]! ** 2 + vertices[i + 1]! ** 2 + vertices[i + 2]! ** 2
}

export function area(vertices: Float32Array, start: number) {
  const a = square(vertices, start + 3),
    b = square(vertices, start + 6),
    c = square(vertices, start + 9)
  return Math.PI * Math.sqrt(Math.max(a * b, a * c, b * c))
}

function turn(values: Float64Array, row: number, p: number, q: number, cosine: number, sine: number) {
  const a = values[row + p]!,
    b = values[row + q]!
  values[row + p] = cosine * a - sine * b
  values[row + q] = sine * a + cosine * b
}

// Each rotation diagonalises a symmetric pair and turns the corresponding basis vectors with it.
function rotate(matrix: Float64Array, basis: Float64Array, p: number, q: number) {
  const off = matrix[3 * p + q]!
  if (!off) return
  const theta = (matrix[4 * q]! - matrix[4 * p]!) / (2 * off)
  const tangent = (theta < 0 ? -1 : 1) / (Math.abs(theta) + Math.sqrt(1 + theta * theta))
  const cosine = 1 / Math.sqrt(1 + tangent * tangent)
  const sine = tangent * cosine
  matrix[4 * p]! -= tangent * off
  matrix[4 * q]! += tangent * off
  matrix[3 * p + q] = matrix[3 * q + p] = 0
  const other = 3 - p - q
  turn(matrix, 3 * other, p, q, cosine, sine)
  matrix[3 * p + other] = matrix[3 * other + p]!
  matrix[3 * q + other] = matrix[3 * other + q]!
  for (let row = 0; row < 9; row += 3) turn(basis, row, p, q, cosine, sine)
}

function axes(matrix: Float64Array, basis: Float64Array, vertices: Float32Array, start: number) {
  basis.fill(0)
  basis[0] = basis[4] = basis[8] = 1
  for (let sweep = 0; sweep < 8; sweep++) {
    if (!matrix[1] && !matrix[2] && !matrix[5]) break
    rotate(matrix, basis, 0, 1)
    rotate(matrix, basis, 0, 2)
    rotate(matrix, basis, 1, 2)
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

function skinMerger(source: Float32Array, target: Float32Array) {
  const joints = new Uint32Array(source.buffer, source.byteOffset, source.length)
  const result = new Uint32Array(target.buffer, target.byteOffset, target.length)
  const totals = new Float64Array(jointLimit)
  const active = new Uint32Array(jointLimit)
  return function mergeSkin(points: Int32Array, masses: Float64Array, count: number, offset: number) {
    if (count === 1) {
      for (let i = 0; i < 8; i++) result[offset + i] = joints[points[0]! * 8 + i]!
      return
    }
    let used = 0
    for (let i = 0; i < count; i++) {
      const start = points[i]! * 8
      for (let slot = start; slot < start + 4; slot++) {
        const weight = masses[i]! * source[slot + 4]!
        if (!weight) continue
        const joint = joints[slot]!
        if (!totals[joint]) active[used++] = joint
        totals[joint]! += weight
      }
    }
    // Select only the four strongest joints, breaking equal weights by joint index.
    const length = Math.min(used, 4)
    let sum = 0
    for (let i = 0; i < length; i++) {
      let best = i
      for (let j = i + 1; j < used; j++) {
        const a = active[j]!,
          b = active[best]!
        if (totals[a]! > totals[b]! || (totals[a] === totals[b] && a < b)) best = j
      }
      const joint = active[best]!
      active[best] = active[i]!
      active[i] = joint
      result[offset + i] = joint
      sum += totals[joint]!
    }
    for (let i = 0; i < length; i++) target[offset + 4 + i] = totals[active[i]!]! / sum
    for (let i = 0; i < used; i++) totals[active[i]!] = 0
  }
}

export function mergeCells(source: Geometry, target: Geometry, indices: number[], head: Int32Array, next: Int32Array) {
  const input = source.vertices,
    output = target.vertices
  const mergeSkin = source.skin && skinMerger(source.skin, target.skin!)
  const mean = new Float64Array(3),
    colour = new Float64Array(3)
  const covariance = new Float64Array(9),
    basis = new Float64Array(9)
  const points = new Int32Array(indices.length),
    masses = new Float64Array(indices.length)
  const representatives: number[] = []
  for (let cell = 0; cell < head.length; cell++) {
    const start = cell * 16
    let count = 0,
      total = 0,
      best = 0
    for (let row = head[cell]!; row !== -1; row = next[row]!) {
      const point = indices[row]!
      points[count] = point
      const mass = input[point * 16 + 15]! * area(input, point * 16)
      masses[count] = mass
      if (mass > masses[best]!) best = count
      total += mass
      count++
    }
    if (count === 1 || !total) {
      const primary = points[0]!
      for (let i = 0; i < 16; i++) output[start + i] = input[primary * 16 + i]!
      mergeSkin?.(points, masses, 1, cell * 8)
      representatives.push(primary)
      continue
    }
    representatives.push(points[best]!)
    mergeSkin?.(points, masses, count, cell * 8)
    mean.fill(0)
    colour.fill(0)
    for (let i = 0; i < count; i++) {
      const offset = points[i]! * 16
      const weight = masses[i]! / total
      for (let axis = 0; axis < 3; axis++) {
        mean[axis]! += weight * input[offset + axis]!
        colour[axis]! += weight * srgbToLinear(input[offset + 12 + axis]!)
      }
    }
    for (let axis = 0; axis < 3; axis++) {
      output[start + axis] = mean[axis]!
      const value = colour[axis]!
      output[start + 12 + axis] = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
    }
    covariance.fill(0)
    for (let i = 0; i < count; i++) {
      const offset = points[i]! * 16
      const weight = masses[i]! / total
      for (let row = 0; row < 3; row++)
        for (let column = row; column < 3; column++) {
          let value = (input[offset + row]! - mean[row]!) * (input[offset + column]! - mean[column]!)
          for (let axis = offset + 3; axis < offset + 12; axis += 3) value += input[axis + row]! * input[axis + column]!
          covariance[column * 3 + row] = covariance[row * 3 + column]! += weight * value
        }
    }
    axes(covariance, basis, output, start)
    output[start + 15] = Math.min(1, total / area(output, start))
  }
  return representatives
}
