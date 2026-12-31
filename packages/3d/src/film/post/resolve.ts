import { filmOffset } from '../../shaders/physical/frame/layout.ts'
export function halton3D(index: number, base: number) {
  let value = 0,
    weight = 1
  while (index > 0) {
    weight /= base
    value += (index % base) * weight
    index = Math.floor(index / base)
  }
  return value
}
export function jitter3D(matrix: Float32Array, width: number, height: number, frame: number, film: Float32Array) {
  const projection = matrix.slice()
  const index = 1 + (frame % 16)
  film[filmOffset.jitterX] = (2 * halton3D(index, 2) - 1) / width
  film[filmOffset.jitterY] = (2 * halton3D(index, 3) - 1) / height
  for (let column = 0; column < 16; column += 4) {
    const w = matrix[column + 3]!
    projection[column] = matrix[column]! + film[filmOffset.jitterX]! * w
    projection[column + 1] = matrix[column + 1]! + film[filmOffset.jitterY]! * w
  }
  return projection
}
