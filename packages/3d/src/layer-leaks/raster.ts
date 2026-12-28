import { directions, project, roundPixel, view, type Surface, type View } from '../check-poses/views.ts'

const unit = 256
export function drawTriangles(
  surface: Surface,
  frame: View,
  depths: Float64Array,
  back?: Float64Array,
  points = new Float64Array(surface.positions.length),
) {
  const { positions, indices } = surface
  const { width, height, scale, offsetX, offsetY } = frame
  const flipY = frame.front.y === 1
  let split = false
  for (let i = 0; i < positions.length; i += 3) {
    const x = project(positions, i, frame.right) * scale,
      y = project(positions, i, frame.up) * scale
    points[i] = roundPixel(unit * (x + offsetX))
    points[i + 1] = roundPixel(unit * (y + offsetY))
    points[i + 2] = project(positions, i, frame.front)
    // Ties round toward +infinity. A reflected half subpixel needs its own raster.
    if (
      back &&
      (flipY
        ? points[i + 1]! + roundPixel(unit * (frame.reverseY - y)) !== (height - 1) * unit
        : points[i]! + roundPixel(unit * (frame.reverseX - x)) !== (width - 1) * unit)
    )
      split = true
  }
  if (split) {
    const opposite = directions.find(
      (d) => d.front.x === -frame.front.x && d.front.y === -frame.front.y && d.front.z === -frame.front.z,
    )!
    drawTriangles(surface, view([], opposite, frame, frame), back!)
    back = undefined
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]! * 3,
      b = indices[i + 1]! * 3,
      c = indices[i + 2]! * 3
    const x = points[a]! | 0,
      xb = points[b]! | 0,
      xc = points[c]! | 0
    const start = (Math.min(x, xb, xc) + 255) >> 8,
      end = Math.max(x, xb, xc) >> 8
    if (start > end) continue
    const y = points[a + 1]! | 0,
      yb = points[b + 1]! | 0,
      yc = points[c + 1]! | 0
    const bottom = (Math.min(y, yb, yc) + 255) >> 8,
      top = Math.max(y, yb, yc) >> 8
    if (bottom > top) continue
    const bx = xb - x,
      by = yb - y,
      cx = xc - x,
      cy = yc - y
    const area = bx * cy - by * cx
    if (!area || (area < 0 && !back)) continue
    const sign = area > 0 ? 1 : -1,
      target = area > 0 ? depths : back!,
      z = points[a + 2]!
    for (let row = bottom; row <= top; row++) {
      const dy = row * unit - y
      for (let column = start; column <= end; column++) {
        const dx = column * unit - x
        const u = dx * cy - dy * cx,
          v = dy * bx - dx * by
        if (u * sign < 0 || v * sign < 0 || (u + v - area) * sign > 0) continue
        const depth = sign * (z + ((points[b + 2]! - z) * u + (points[c + 2]! - z) * v) / area)
        const pixel =
          area > 0
            ? row * width + column
            : flipY
              ? (height - 1 - row) * width + column
              : row * width + width - 1 - column
        target[pixel] = Math.max(depth, target[pixel]!)
      }
    }
  }
}
