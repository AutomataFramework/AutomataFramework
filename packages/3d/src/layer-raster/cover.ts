import { clamp } from '@automataframework/core'
import { project, roundPixel, type View } from '../check-poses/views.ts'

export type Cloud = {
  positions: Float64Array
  axes: Float64Array
  opacity: Float32Array
  radius: Float64Array
  layers: Uint16Array
}
export const extent = 1.18
const unit = 32
const smallRadius = 7 * unit
// For this interval [-0.697, 0], twelve terms put the Gaussian below float32 rounding error.
const weights = Float32Array.from({ length: 4097 }, (_, i) => {
  const exponent = (-0.5 * extent * extent * i) / 4096
  let value = 1
  for (let degree = 12; degree > 0; degree--) value = 1 + (value * exponent) / degree
  return value
})

// A row of the clipped footprint fits in at most two words for small splats.
function covered(rows: Uint32Array, stride: number, x: number, y: number, r: number, width: number, height: number) {
  const left = ((x - r + 31) >> 5) + 16,
    right = ((x + r) >> 5) + 16
  const top = (y + r) >> 5
  if (x < -smallRadius || x > width * unit + smallRadius || y < -smallRadius || y > height * unit + smallRadius)
    return true
  const bits = (1 << (right - left + 1)) - 1,
    shift = left & 31
  const low = bits << shift,
    high = (bits >>> 1) >>> (31 - shift)
  const bottom = (y - r + 31) >> 5
  const first = (bottom + 16) * stride + (left >>> 5),
    last = first + (top - bottom) * stride
  if (!high) {
    // The one-pixel minimum spans at least two rows. Most footprints span two or three.
    if (top - bottom <= 2) return !((rows[first]! | rows[first + stride]! | rows[last]!) & low)
    for (let i = first; i <= last; i += stride) if (rows[i]! & low) return false
  } else for (let i = first; i <= last; i += stride) if ((rows[i]! & low) | (rows[i + 1]! & high)) return false
  return true
}

export type DepthGate = {
  expected: Uint16Array
  depths: Float64Array[]
  exits: Float64Array[]
  faces: Uint32Array[]
  associated?: ((outer: number, outerFace: number, face: number, splat: number) => boolean) | undefined
  layers: { order: number }[]
  tolerance: number
}
function ellipse(
  cloud: Cloud,
  index: number,
  frame: View,
  scratch: Ink,
  x: number,
  y: number,
  gate?: DepthGate,
  depth = 0,
) {
  const { axes, opacity } = cloud
  const { right, up, scale, width, height } = frame
  const { remaining, rows, stride } = scratch
  const layer = cloud.layers[index]!
  const cover = scratch.cover[layer]!
  let xx = 0,
    yy = 0,
    xy = 0
  const axial = !right.x || !right.z
  for (let i = index * 9; i < index * 9 + 9; i += 3) {
    const horizontal =
        (axial ? (right.x ? axes[i]! * right.x : axes[i + 2]! * right.z) : project(axes, i, right)) * scale,
      vertical = (axial ? (up.y ? axes[i + 1]! : axes[i + 2]! * up.z) : project(axes, i, up)) * scale
    xx += horizontal * horizontal
    yy += vertical * vertical
    xy += horizontal * vertical
  }
  // Match Plain's one-pixel minimum. Quantise the quadratic form before testing its edge.
  xx = Math.max(1, xx)
  yy = Math.max(1, yy)
  const factor = 65536 / Math.max(xx, yy)
  const a = roundPixel(yy * factor),
    b = Math.round(-2 * xy * factor),
    c = roundPixel(xx * factor)
  const edge = roundPixel((xx * yy - xy * xy) * factor * unit * unit * extent * extent)
  if (edge <= 0) return
  const centre = clamp(roundPixel(y / unit), 0, height - 1) * width + clamp(roundPixel(x / unit), 0, width - 1)
  const rx = extent * Math.sqrt(xx),
    ry = extent * Math.sqrt(yy)
  const start = clamp(Math.ceil(x / unit - rx), 0, width),
    end = clamp(Math.floor(x / unit + rx), -1, width - 1)
  const top = clamp(Math.floor(y / unit + ry), -1, height - 1)
  for (let row = clamp(Math.ceil(y / unit - ry), 0, height); row <= top; row++) {
    const dy = row * unit - y
    for (let column = start; column <= end; column++) {
      const pixel = row * width + column
      if (!remaining[pixel]) continue
      const dx = column * unit - x
      const distance = a * dx * dx + b * dx * dy + c * dy * dy
      if (distance > edge) continue
      if (gate) {
        const outer = gate.expected[pixel]!
        if (gate.layers[layer]!.order < gate.layers[outer]!.order) {
          const target = gate.depths[outer]![pixel]!
          if (
            depth > target + gate.tolerance ||
            (gate.associated && !gate.associated(outer, gate.faces[outer]![pixel]!, -1, index))
          )
            continue
          const innerDepth = gate.depths[layer]![centre]!
          const outerDepth = gate.depths[outer]![centre]!
          const exit = gate.exits[layer]![centre]!
          if (
            depth > target &&
            gate.depths[layer]![pixel]! < target - 0.001 &&
            (outerDepth < depth - gate.tolerance || (gate.associated && innerDepth < depth - 0.01))
          )
            continue
          const front = Math.max(innerDepth, exit)
          if (front > target && (outerDepth < front - gate.tolerance || exit > outerDepth + 0.002)) continue
        }
      }
      const alpha = opacity[index]! * weights[clamp(roundPixel((distance * 4096) / edge), 0, 4096)]!
      const contribution = remaining[pixel]! * alpha
      cover[pixel]! += contribution
      remaining[pixel] = cover[pixel]! > 0.5 ? 0 : remaining[pixel]! - contribution
      if (!remaining[pixel]) {
        rows[(row + 16) * stride + ((column + 16) >>> 5)]! &= ~(1 << (column + 16))
        scratch.openPixels--
      }
    }
  }
}
type Ink = ReturnType<typeof ink>
export function ink({ width, height }: Pick<View, 'width' | 'height'>, layers: number, count: number) {
  const stride = Math.ceil(width / 32) + 2
  const size = width * height
  return {
    stride,
    rows: new Uint32Array((height + 32) * stride),
    remaining: new Float32Array(size),
    openPixels: 0,
    cover: Array.from({ length: layers }, () => new Float32Array(size)),
    keys: new Uint32Array(count),
    order: new Uint32Array(count),
    scratch: new Uint32Array(count),
    depth: new Float64Array(count),
    lower: new Uint32Array(4096),
    upper: new Uint32Array(4096),
    sortedXYR: new Float64Array(count * 4),
    split: false,
  }
}

export function drawSplats(
  cloud: Cloud,
  frame: View,
  layerCount: number,
  expected?: Uint16Array,
  paint = ink(frame, layerCount, cloud.radius.length),
  reverse = false,
  gate?: DepthGate,
) {
  const { remaining, rows, cover, stride, order, keys, sortedXYR } = paint
  const { width, height } = frame
  rows.fill(0)
  remaining.fill(0)
  for (const layer of cover) layer.fill(0)
  paint.openPixels = 0
  for (let i = 0; i < remaining.length; i++) {
    if (expected && !expected[i]) continue
    remaining[i] = 1
    paint.openPixels++
    const x = (i % width) + 16
    rows[(Math.floor(i / width) + 16) * stride + (x >>> 5)]! |= 1 << x
  }
  if (!paint.openPixels) {
    paint.split = true
    return cover
  }
  if (!reverse || paint.split) {
    frontToBack(cloud, frame, paint)
    reverse = false
  }
  // Reverse the run order only. Equal-depth splats retain their source order.
  const flipY = frame.front.y === -1
  const step = reverse ? -1 : 1
  const horizontal = reverse && !flipY ? 2 : 0,
    vertical = reverse && flipY ? 2 : 1

  for (let i = reverse ? order.length - 1 : 0; i >= 0 && i < order.length; i += step) {
    if (!paint.openPixels) break
    const end = i
    if (reverse) while (i > 0 && keys[order[i]!] === keys[order[i - 1]!]) i--
    for (let j = i; j <= end; j++) {
      const x = sortedXYR[j * 4 + horizontal]!,
        y = sortedXYR[j * 4 + vertical]!,
        r = sortedXYR[j * 4 + 3]!
      if (r < smallRadius && covered(rows, stride, x, y, r, width, height)) continue
      ellipse(cloud, order[j]!, frame, paint, x, y, gate, paint.depth[order[j]!]! * (reverse ? -1 : 1))
    }
  }
  return cover
}

// Stable radix sort over 24 bits of depth in the figure's own bounds.
function frontToBack({ positions, radius }: Cloud, frame: View, paint: Ink) {
  const { depth, keys, order, scratch, lower, upper, sortedXYR } = paint
  lower.fill(0)
  upper.fill(0)
  paint.split = false
  let near = -Infinity,
    far = Infinity
  // The first camera of each axial pair faces a positive unit axis.
  const axis = frame.front.x === 1 ? 0 : frame.front.y === 1 ? 1 : frame.front.z === 1 ? 2 : -1
  for (let i = 0; i < depth.length; i++) {
    const z = axis >= 0 ? positions[3 * i + axis]! : project(positions, i * 3, frame.front)
    depth[i] = z
    near = Math.max(near, z)
    far = Math.min(far, z)
  }
  const scale = near === far ? 0 : 0xffffff / (near - far)
  for (let i = 0; i < depth.length; i++) {
    const key = roundPixel((near - depth[i]!) * scale)
    keys[i] = key
    // A half-bin can round up from both ends. Sort that opposing view independently.
    if (scale && key + roundPixel((depth[i]! - far) * scale) !== 0xffffff) paint.split = true
    lower[key & 4095]!++
    upper[key >>> 12]!++
  }
  for (const bins of [lower, upper]) {
    let sum = 0
    for (let i = 0; i < bins.length; i++) {
      const count = bins[i]!
      bins[i] = sum
      sum += count
    }
  }
  for (let i = 0; i < depth.length; i++) scratch[lower[keys[i]! & 4095]!++] = i
  for (let i = 0; i < depth.length; i++) {
    const index = scratch[i]!
    order[upper[keys[index]! >>> 12]!++] = index
  }
  for (let i = 0; i < order.length; i++) {
    const index = order[i]!
    const start = index * 3
    const x =
      (axis < 0 ? project(positions, start, frame.right) : axis === 0 ? -positions[start + 2]! : positions[start]!) *
      frame.scale
    const y =
      (axis < 0 ? project(positions, start, frame.up) : axis === 1 ? -positions[start + 2]! : positions[start + 1]!) *
      frame.scale
    sortedXYR[i * 4] = roundPixel((x + frame.offsetX) * unit)
    sortedXYR[i * 4 + 1] = roundPixel((y + frame.offsetY) * unit)
    sortedXYR[i * 4 + 2] = roundPixel((frame.front.y === 1 ? frame.reverseY - y : frame.reverseX - x) * unit)
    sortedXYR[i * 4 + 3] = Math.floor(unit * Math.max(extent, radius[index]! * frame.scale))
  }
}
