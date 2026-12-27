import type { Vector3D } from '@automataframework/core'
import { drawTriangles, type Surface, type View } from './raster.ts'
import { drawSplats, type Cloud } from './cover.ts'

/** Identifies where an inner layer shows through an outer layer in a test pose. */
export type LayerLeak = {
  readonly pose: string
  readonly direction: string
  readonly inner: string
  readonly outer: string
  /** A pixel on the exposed surface, in metres. */
  readonly position3D: Vector3D
  readonly pixels: number
  readonly source: 'mesh' | 'splats'
}
export type Layer = { name: string; order: number }
const tolerance = 0.04

// A cut-out has no depth of its own. Only bridge a fully enclosed gap,
// never a neckline or a hem open to the outside of the garment.
function holes(depth: Float64Array, width: number, inner: Float64Array, expected: Uint16Array, layer: number) {
  const seen = new Uint8Array(depth.length)
  const queue = new Uint32Array(depth.length)
  const steps = [1, -1, width, -width]
  // Discard the exterior spans on each row before searching the few gaps between them.
  for (let row = 0; row < depth.length; row += width) {
    let left = row,
      right = row + width - 1
    while (left <= right && depth[left] === -Infinity) seen[left++] = 1
    while (right >= left && depth[right] === -Infinity) seen[right--] = 1
  }
  function fillGap(start: number) {
    let closed = true,
      head = 0,
      tail = 1
    let near = -Infinity,
      far = Infinity
    queue[0] = start
    seen[start] = 2
    while (head < tail) {
      const pixel = queue[head++]!
      if (pixel < width || pixel >= depth.length - width || pixel % width === 0 || pixel % width === width - 1)
        closed = false
      for (const step of steps) {
        const next = pixel + step
        if (next < 0 || next >= depth.length) continue
        if (seen[next] === 1) closed = false
        if (seen[next]) continue
        const value = depth[next]!
        if (value === -Infinity) {
          seen[next] = 2
          queue[tail++] = next
        } else if (closed) {
          near = Math.max(near, value)
          far = Math.min(far, value)
        }
      }
    }
    if (!closed || near - far > 2 * tolerance) return
    for (let i = 0; i < tail; i++) {
      const pixel = queue[i]!
      if (Math.abs(inner[pixel]! - (near + far) / 2) <= tolerance) expected[pixel] = layer
    }
  }
  for (let start = 0; start < depth.length; start++) if (!seen[start] && depth[start] === -Infinity) fillGap(start)
}

function groups(frame: View, pixels: Uint32Array, nearest: Float64Array) {
  const { width } = frame
  const queue = new Uint32Array(pixels.length)
  const steps = [1, -1, width, -width]
  const results = []
  for (let start = 0; start < pixels.length; start++) {
    const pair = pixels[start]!
    if (!pair) continue
    queue[0] = start
    pixels[start] = 0
    let count = 1
    for (let i = 0; i < count; i++) {
      for (const step of steps) {
        const next = queue[i]! + step
        if (pixels[next] !== pair) continue
        pixels[next] = 0
        queue[count++] = next
      }
    }
    if (count < 4) continue
    const middle = queue[Math.floor(count / 2)]!
    results.push({ pair, pixels: count, position3D: frame.position(middle, nearest[middle]!) })
  }
  return results
}

function meshPictures(frame: View, surfaces: Surface[], layers: Layer[]) {
  const size = frame.width * frame.height
  const depths = layers.map(() => new Float64Array(size).fill(-Infinity))
  for (const surface of surfaces) drawTriangles(surface, frame, depths[surface.layer]!)
  const nearest = new Float64Array(size).fill(-Infinity)
  const visible = new Uint16Array(size)
  for (const [layer, depth] of depths.entries()) {
    for (let i = 0; i < size; i++)
      if (depth[i] !== -Infinity && depth[i]! >= nearest[i]!) {
        nearest[i] = depth[i]!
        visible[i] = layer
      }
  }
  const expected = new Uint16Array(size)
  for (let layer = 1; layer < layers.length; layer++) {
    if (layers[layer]!.order === Infinity) continue
    const depth = depths[layer]!
    holes(depth, frame.width, nearest, expected, layer)
    for (let i = 0; i < size; i++) if (nearest[i]! - depth[i]! <= tolerance) expected[i] = layer
  }
  return { nearest, visible, expected }
}

function insideSilhouette(nearest: Float64Array, pixel: number, width: number) {
  return (
    nearest[pixel] !== -Infinity &&
    nearest[pixel - 1] !== -Infinity &&
    nearest[pixel + 1] !== -Infinity &&
    nearest[pixel - width] !== -Infinity &&
    nearest[pixel + width] !== -Infinity
  )
}

export function compareLayers(frame: View, surfaces: Surface[], layers: Layer[], cloud?: Cloud) {
  const { nearest, visible, expected } = meshPictures(frame, surfaces, layers)
  const size = nearest.length
  const cover = cloud && drawSplats(cloud, frame, layers.length, expected)
  const mesh = new Uint32Array(size),
    splats = new Uint32Array(size)
  const { width } = frame
  for (let i = width; i < size - width; i++) {
    const outer = expected[i]!
    if (!outer || !insideSilhouette(nearest, i, width)) continue
    const rank = layers[outer]!.order
    if (layers[visible[i]!]!.order < rank) mesh[i] = outer * layers.length + visible[i]!
    if (!cover || mesh[i]) continue
    let dominant = 0
    for (let j = 1; j < cover.length; j++) if (cover[j]![i]! > cover[dominant]![i]!) dominant = j
    if (cover[dominant]![i]! > 0 && layers[dominant]!.order < rank) splats[i] = outer * layers.length + dominant
  }
  function collect(picture: Uint32Array, source: LayerLeak['source']) {
    return groups(frame, picture, nearest).map(({ pair, pixels, position3D }) => ({
      pixels,
      position3D,
      source,
      inner: layers[pair % layers.length]!.name,
      outer: layers[Math.floor(pair / layers.length)]!.name,
    }))
  }
  return [...collect(mesh, 'mesh'), ...(cover ? collect(splats, 'splats') : [])]
}
