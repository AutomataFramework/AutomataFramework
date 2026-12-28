import { cloudSurface } from '../figure-draw/parts/surface.ts'
import { prepareSplats } from '../figure-draw/splats/levels.ts'
import { attributes3D } from './skin.ts'
import type { Skin } from '../models/skins.ts'
import type { BatchStore3D, ProgramSource3D } from '../geometry/batches.ts'
import type { Splats } from '../models/splats.ts'
import { compose, multiply } from '../geometry/matrix.ts'
import { type Surface, place3D } from './surfaces.ts'

// Store the shortest axis first. The other two define its facing in the projected image.
function instances(points: {
  count: number
  matrix: Splats['matrix']
  positions: ArrayLike<number>
  rotations: ArrayLike<number>
  scales: ArrayLike<number>
  colours: number[] | Float32Array
  opacity: ArrayLike<number>
}) {
  const { count, positions, scales, rotations, colours, opacity, matrix } = points
  const vertices = new Float32Array(count * 16)
  for (let index = 0; index < count; index++) {
    const start = index * 16
    const vector = (values: ArrayLike<number>, offset = index * 3) => ({
      x: values[offset]!,
      y: values[offset + 1]!,
      z: values[offset + 2]!,
    })
    const { x, y, z } = vector(rotations, index * 4)
    const w = rotations[index * 4 + 3]!
    const magnitude = Math.sqrt(x * x + y * y + z * z + w * w)
    const rotation = magnitude ? { x: x / magnitude, y: y / magnitude, z: z / magnitude, w: w / magnitude } : undefined
    const axes = multiply(matrix, compose(vector(positions), rotation, vector(scales)))
    const squaredLength = (offset: number) => axes[offset]! ** 2 + axes[offset + 1]! ** 2 + axes[offset + 2]! ** 2
    let shortest = 0
    for (const offset of [4, 8]) if (squaredLength(offset) < squaredLength(shortest) * 0.99999) shortest = offset
    vertices.set(axes.subarray(12, 15), start)
    for (let axis = 0; axis < 3; axis++) {
      const offset = (shortest + 4 * axis) % 12
      vertices.set(axes.subarray(offset, offset + 3), start + 3 + axis * 3)
    }
    vertices.set(colours.slice(index * 3, index * 3 + 3), start + 12)
    vertices[start + 15] = opacity[index]!
  }
  return vertices
}

// Differentiate the perspective divide along each axis. A Cholesky factor of
// the projected covariance maps the unit circle to the screen ellipse.
const shaders: ProgramSource3D = { pass: 'splat' }
export const animatedCloud3D = { pass: 'splat' as const, skinned: true }
export function splatSurface3D(backend: BatchStore3D) {
  const program = backend.createProgram(shaders)
  const surface: Surface = {
    name: 'splat',
    program,
    prepare: (vertices) => prepareSplats(backend.createGeometry({ vertices, program })),
    draw: place3D,
  }
  function prepareSkin(points: Splats, skin: Skin['primitives'][number]) {
    const geometry = backend.createGeometry({
      vertices: instances(points),
      ...(points.regions && { regions: points.regions }),
      program: backend.createProgram(animatedCloud3D),
      skin: attributes3D(skin),
    })
    cloudSurface.set(geometry, points)
    return prepareSplats(geometry)
  }
  return {
    ...surface,
    prepareSkin,
    prepareModel: (points: Splats) =>
      prepareSplats(
        backend.createGeometry({
          vertices: instances(points),
          program,
          ...(points.regions && { regions: points.regions }),
        }),
      ),
  }
}

export function cloudVertices3D(points: {
  positions: Float32Array
  rotations: Float32Array
  scales: Float32Array
  opacity: Float32Array
  colors: Uint8Array
}) {
  const { positions, rotations, scales, opacity, colors } = points
  const count = opacity.length
  const channels = colors.length / count
  const colours = new Float32Array(count * 3)
  for (let point = 0; point < count; point++)
    for (let channel = 0; channel < 3; channel++)
      colours[point * 3 + channel] = colors[point * channels + channel]! / 255
  return instances({ positions, rotations, scales, opacity, colours, count, matrix: compose({ x: 0, y: 0, z: 0 }) })
}
