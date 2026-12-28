import { clamp } from '@automataframework/core'
import { project, type View } from './raster.ts'

export type Cloud = {
  positions: Float64Array
  axes: Float64Array
  opacity: Float32Array
  radius: Float64Array
  layers: Uint16Array
}
const extent = 1.18
const unit = 32
// For this interval [-0.697, 0], twelve terms put the Gaussian below float32 rounding error.
const weights = Float32Array.from({ length: 4097 }, (_, i) => {
  const exponent = (-0.5 * extent * extent * i) / 4096
  let value = 1
  for (let degree = 12; degree > 0; degree--) value = 1 + (value * exponent) / degree
  return value
})

// Each bit flags a pixel still open to a deeper splat. Test a whole row of
// the conservative footprint at once before reading the three ellipsoid axes.
function covered(rows: Uint32Array, stride: number, x: number, y: number, radius: number) {
  const left = x - radius + 16
  const start = (y - radius + 8) * stride + (left >>> 5)
  const bits = (1 << (2 * radius + 1)) - 1
  const shift = left & 31
  const low = bits << shift,
    high = (bits >>> 1) >>> (31 - shift)
  for (let i = start; i <= start + 2 * radius * stride; i += stride)
    if ((rows[i]! & low) | (rows[i + 1]! & high)) return false
  return true
}
function ellipse(
  cloud: Cloud,
  index: number,
  frame: View,
  cover: Float32Array,
  remaining: Float32Array,
  rows: Uint32Array,
  stride: number,
) {
  const { positions, axes, opacity } = cloud
  const { right, up, scale, width, height } = frame
  const centreX = project(positions, index * 3, right) * scale + frame.offsetX
  const centreY = project(positions, index * 3, up) * scale + frame.offsetY
  const reach = cloud.radius[index]! * scale
  if (
    reach < 7 &&
    covered(rows, stride, Math.round(centreX), Math.round(centreY), Math.max(1, Math.floor(reach + 0.5 + 0.5 / unit)))
  )
    return
  const x = Math.round(centreX * unit),
    y = Math.round(centreY * unit)
  let xx = 0,
    yy = 0,
    xy = 0
  for (let i = index * 9; i < index * 9 + 9; i += 3) {
    const horizontal = project(axes, i, right) * scale,
      vertical = project(axes, i, up) * scale
    xx += horizontal * horizontal
    yy += vertical * vertical
    xy += horizontal * vertical
  }
  // Match Plain's one-pixel minimum. Quantise the quadratic form before testing its edge.
  xx = Math.max(1, xx)
  yy = Math.max(1, yy)
  const factor = 65536 / Math.max(xx, yy)
  const a = Math.round(yy * factor),
    b = Math.round(-2 * xy * factor),
    c = Math.round(xx * factor)
  const edge = Math.round((xx * yy - xy * xy) * factor * unit * unit * extent * extent)
  if (edge <= 0) return
  const rx = extent * Math.sqrt(xx),
    ry = extent * Math.sqrt(yy)
  const start = clamp(Math.ceil(x / unit - rx), 0, width),
    end = clamp(Math.floor(x / unit + rx), -1, width - 1)
  const top = clamp(Math.floor(y / unit + ry), -1, height - 1)
  for (let row = clamp(Math.ceil(y / unit - ry), 0, height); row <= top; row++) {
    const dy = row * unit - y
    for (let column = start; column <= end; column++) {
      const dx = column * unit - x
      const distance = a * dx * dx + b * dx * dy + c * dy * dy
      if (distance > edge) continue
      const pixel = row * width + column
      if (!remaining[pixel]) continue
      const alpha = opacity[index]! * weights[clamp(Math.round((distance * 4096) / edge), 0, 4096)]!
      const contribution = remaining[pixel]! * alpha
      cover[pixel]! += contribution
      remaining[pixel] = cover[pixel]! > 0.5 ? 0 : remaining[pixel]! - contribution
      if (!remaining[pixel]) rows[(row + 8) * stride + ((column + 16) >>> 5)]! &= ~(1 << (column + 16))
    }
  }
}
export function radii(axes: Float64Array) {
  const radius = new Float64Array(axes.length / 9)
  for (let i = 0; i < radius.length; i++) {
    let sum = 0
    for (let j = i * 9; j < i * 9 + 9; j++) sum += axes[j]! ** 2
    radius[i] = extent * Math.sqrt(sum)
  }
  return radius
}
export function drawSplats(cloud: Cloud, frame: View, layerCount: number, expected?: Uint16Array) {
  const { positions, layers } = cloud
  const size = frame.width * frame.height
  const remaining = new Float32Array(size).fill(1)
  if (expected) for (let i = 0; i < size; i++) if (!expected[i]) remaining[i] = 0
  const cover = Array.from({ length: layerCount }, () => new Float32Array(size))
  const stride = Math.ceil((frame.width + 32) / 32)
  const rows = new Uint32Array((frame.height + 16) * stride)
  for (let i = 0; i < size; i++) {
    const x = (i % frame.width) + 16
    if (remaining[i]) rows[(Math.floor(i / frame.width) + 8) * stride + (x >>> 5)]! |= 1 << x
  }
  const order = frontToBack(positions, frame)
  for (let i = 0; i < order.length; i++) {
    const index = order[i]!
    ellipse(cloud, index, frame, cover[layers[index]!]!, remaining, rows, stride)
  }
  return cover
}

// Stable radix sort over 24 bits of depth in the figure's own bounds.
function frontToBack(positions: Float64Array, frame: View) {
  const depth = new Float64Array(positions.length / 3)
  let near = -Infinity,
    far = Infinity
  for (let i = 0; i < depth.length; i++) {
    const z = project(positions, i * 3, frame.front)
    depth[i] = z
    near = Math.max(near, z)
    far = Math.min(far, z)
  }
  const scale = near === far ? 0 : 0xffffff / (near - far)
  const order = new Uint32Array(depth.length)
  const scratch = new Uint32Array(depth.length)
  const lower = new Uint32Array(4096),
    upper = new Uint32Array(4096)
  for (let i = 0; i < depth.length; i++) {
    const key = Math.round((near - depth[i]!) * scale)
    depth[i] = key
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
  for (let i = 0; i < depth.length; i++) scratch[lower[depth[i]! & 4095]!++] = i
  for (let i = 0; i < depth.length; i++) {
    const index = scratch[i]!
    order[upper[depth[index]! >>> 12]!++] = index
  }
  return order
}
