import { readRgba3D } from '@automataframework/3d/bake'
import type { Model3D } from '@automataframework/3d/scene'
import { writePng } from '../pictures/png.ts'
import { cross3D, dot3D, normalize3D, subtract3D } from '@automataframework/core'

const point = (values: number[], i: number) => ({ x: values[3 * i]!, y: values[3 * i + 1]!, z: values[3 * i + 2]! })
const directions = Array.from({ length: 16 }, (_, index) => {
  const u = ((index % 4) - 1.5) / 2,
    v = (Math.floor(index / 4) - 1.5) / 2
  const x = (u + v) / 2,
    z = (u - v) / 2
  return normalize3D({ x, y: 1 - Math.abs(x) - Math.abs(z), z })
})
const png = (pixels: Uint8Array) => writePng({ width: 512, height: 512, pixels }, true)
export function render(model: Model3D, size: number[], side: number) {
  const span = Math.sqrt(size.reduce((sum, n) => sum + n * n, 0)) * 1.02
  const colour = new Uint8Array(512 * 512 * 4),
    normal = new Uint8Array(colour.length)
  const depth = new Float64Array(512 * 512).fill(-Infinity)
  const parts = model.meshes.map((mesh) => ({
    mesh,
    image: mesh.material.texture && readRgba3D(mesh.material.texture.bytes),
  }))
  for (const [view, axis] of directions.entries()) {
    const right = normalize3D({ x: axis.z, y: 0, z: -axis.x }),
      up = cross3D(axis, right)
    const left = (view % 4) * 128,
      top = Math.floor(view / 4) * 128
    for (const { mesh, image } of parts) {
      const { indices, positions, coordinates, colours, material, normals } = mesh
      const channels = (colours.length * 3) / positions.length
      const vertices = Array.from({ length: positions.length / 3 }, (_, i) => {
        const p = point(positions, i)
        p.y -= size[1]! / 2
        return {
          p,
          x: left + side * (0.5 + dot3D(p, right) / span),
          y: top + side * (0.5 - dot3D(p, up) / span),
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
            const pixel = 512 * y + x,
              d = a.z * u + b.z * v + c.z * w
            if (d <= depth[pixel]!) continue
            function interpolate(values: number[], stride: number, k: number) {
              return (
                values[first * stride + k]! * u + values[second * stride + k]! * v + values[third * stride + k]! * w
              )
            }
            function texel(k: number, width: number) {
              const value = interpolate(coordinates, 2, k)
              return Math.floor((value - Math.floor(value)) * width)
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
            colour[target + 3] = alpha
            for (let k = 0; k < 3; k++) {
              const tint = channels > k ? interpolate(colours, channels, k) : 1
              colour[target + k] = Math.round((image?.pixels[source + k] ?? 255) * material.factor[k]! * tint)
            }
            depth[pixel] = d
            normal[target] = Math.round((n.x + 1) * 127.5)
            normal[target + 1] = Math.round((n.y + 1) * 127.5)
            normal[target + 2] = Math.round((n.z + 1) * 127.5)
            normal[target + 3] = Math.round(((2 * d) / span + 1) * 127.5)
          }
      }
    }
  }

  return { impostor: { directions, span, side }, files: { 'colour.png': png(colour), 'normal-depth.png': png(normal) } }
}
