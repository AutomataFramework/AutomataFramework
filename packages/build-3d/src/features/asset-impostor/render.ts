import { readRgba3D } from '@automataframework/3d/bake'
import type { Model3D } from '@automataframework/3d/scene'
import { writePng } from '../pictures/png.ts'
import { cross3D, dot3D, normalize3D, subtract3D } from '@automataframework/core'

const point = (values: number[], i: number) => ({ x: values[3 * i]!, y: values[3 * i + 1]!, z: values[3 * i + 2]! })
export const directions = Array.from({ length: 16 }, (_, index) => {
  const u = ((index % 4) - 1.5) / 2,
    v = (Math.floor(index / 4) - 1.5) / 2
  const x = (u + v) / 2,
    z = (u - v) / 2
  return normalize3D({ x, y: 1 - Math.abs(x) - Math.abs(z), z })
})
const png = (pixels: Uint8Array) => writePng({ width: 512, height: 512, pixels }, true)
export function wrappedTexel(value: number, width: number) {
  return Math.min(width - 1, Math.floor((value - Math.floor(value)) * width))
}
const key = normalize3D({ x: -0.4, y: 1, z: 0.32 })
function resolveSamples(
  samples: Uint8Array,
  surface: Uint8Array,
  side: number,
  view: number,
  colour: Uint8Array,
  normal: Uint8Array,
) {
  const row = side * 8
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const origin = 2 * row * y + 8 * x
      const target = 4 * ((Math.floor(view / 4) * 128 + y) * 512 + (view % 4) * 128 + x)
      let coverage = 0
      const sums = [0, 0, 0, 0, 0, 0, 0]
      for (const offset of [origin, origin + 4, origin + row, origin + row + 4]) {
        const weight = samples[offset + 3]!
        coverage += weight
        for (let k = 0; k < 3; k++) sums[k] = sums[k]! + samples[offset + k]! * weight
        for (let k = 0; k < 4; k++) sums[3 + k] = sums[3 + k]! + surface[offset + k]! * weight
      }
      if (!coverage) continue
      for (let k = 0; k < 3; k++) colour[target + k] = Math.round(sums[k]! / coverage)
      colour[target + 3] = Math.round(coverage / 4)
      for (let k = 0; k < 4; k++) normal[target + k] = Math.round(sums[k + 3]! / coverage)
    }
}
export function render(model: Model3D, size: number[], side: number) {
  const span = Math.sqrt(size.reduce((sum, n) => sum + n * n, 0)) * 1.02
  const colour = new Uint8Array(512 * 512 * 4),
    normal = new Uint8Array(colour.length)
  const stride = side * 2
  const depth = new Float64Array(stride * stride)
  const samples = new Uint8Array(depth.length * 4),
    surface = new Uint8Array(samples.length)
  const parts = model.meshes.map((mesh) => ({
    mesh,
    image: mesh.material.texture && readRgba3D(mesh.material.texture.bytes),
  }))
  for (const [view, axis] of directions.entries()) {
    const right = normalize3D({ x: axis.z, y: 0, z: -axis.x }),
      up = cross3D(axis, right)
    depth.fill(-Infinity)
    samples.fill(0)
    for (const { mesh, image } of parts) {
      const { indices, positions, coordinates, colours, material, normals } = mesh
      const channels = (colours.length * 3) / positions.length
      const vertices = Array.from({ length: positions.length / 3 }, (_, i) => {
        const p = point(positions, i)
        p.y -= size[1]! / 2
        return {
          p,
          x: stride * (0.5 + dot3D(p, right) / span),
          y: stride * (0.5 - dot3D(p, up) / span),
          z: dot3D(p, axis),
        }
      })
      for (let i = 0; i < indices.length; i += 3) {
        const first = indices[i]!,
          second = indices[i + 1]!,
          third = indices[i + 2]!
        const a = vertices[first]!,
          b = vertices[second]!,
          c = vertices[third]!
        const bx = b.x - a.x,
          by = b.y - a.y,
          cx = c.x - a.x,
          cy = c.y - a.y
        const determinant = bx * cy - by * cx
        if (Math.abs(determinant) < 1e-10) continue
        const face = normalize3D(cross3D(subtract3D(b.p, a.p), subtract3D(c.p, a.p)))
        const light = 0.79 + 0.21 * Math.max(0, dot3D(face, key))
        const endX = Math.ceil(Math.max(a.x, b.x, c.x)),
          endY = Math.ceil(Math.max(a.y, b.y, c.y))
        for (let y = Math.floor(Math.min(a.y, b.y, c.y)); y < endY; y++)
          for (let x = Math.floor(Math.min(a.x, b.x, c.x)); x < endX; x++) {
            const dx = x + 0.5 - a.x,
              dy = y + 0.5 - a.y
            const v = (dx * cy - dy * cx) / determinant,
              w = (dy * bx - dx * by) / determinant,
              u = 1 - v - w
            if (Math.min(u, v, w) < -1e-8) continue
            const pixel = stride * y + x,
              d = a.z * u + b.z * v + c.z * w
            if (d <= depth[pixel]!) continue
            function interpolate(values: number[], components: number, k: number) {
              return (
                values[first * components + k]! * u +
                values[second * components + k]! * v +
                values[third * components + k]! * w
              )
            }
            function texel(k: number, width: number) {
              const value = interpolate(coordinates, 2, k)
              return wrappedTexel(value, width)
            }
            const source = image ? 4 * (texel(1, image.height) * image.width + texel(0, image.width)) : 0
            const target = 4 * pixel
            const n = normals.length
              ? normalize3D({
                  x: interpolate(normals, 3, 0),
                  y: interpolate(normals, 3, 1),
                  z: interpolate(normals, 3, 2),
                })
              : face
            const alpha = Math.round(
              (image?.pixels[source + 3] ?? 255) *
                material.factor[3]! *
                (channels === 4 ? interpolate(colours, 4, 3) : 1),
            )
            if (!alpha) continue
            samples[target + 3] = alpha
            for (let k = 0; k < 3; k++) {
              const tint = channels > k ? interpolate(colours, channels, k) : 1
              samples[target + k] = Math.round((image?.pixels[source + k] ?? 255) * material.factor[k]! * tint * light)
            }
            depth[pixel] = d
            surface[target] = Math.round((n.x + 1) * 127.5)
            surface[target + 1] = Math.round((n.y + 1) * 127.5)
            surface[target + 2] = Math.round((n.z + 1) * 127.5)
            surface[target + 3] = Math.round(((2 * d) / span + 1) * 127.5)
          }
      }
    }
    resolveSamples(samples, surface, side, view, colour, normal)
  }

  return { impostor: { directions, span, side }, files: { 'colour.png': png(colour), 'normal-depth.png': png(normal) } }
}
