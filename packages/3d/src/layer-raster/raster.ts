import { directions, project, roundPixel, view, type Surface, type View } from '../check-poses/views.ts'

const unit = 256
export function drawTriangles(
  surface: Surface,
  frame: View,
  depths: Float64Array,
  back?: Float64Array,
  points = new Float64Array(surface.positions.length),
  exit?: Float64Array,
  oppositeExit?: Float64Array,
  faces?: Uint32Array,
  oppositeFaces?: Uint32Array,
) {
  const { positions, indices } = surface
  const { width, height, scale, offsetX, offsetY } = frame
  const flipY = frame.front.y === 1
  const axis = frame.front.x === 1 ? 0 : flipY ? 1 : frame.front.z === 1 ? 2 : -1
  let split = false
  for (let i = 0; i < positions.length; i += 3) {
    const x = (axis < 0 ? project(positions, i, frame.right) : axis === 0 ? -positions[i + 2]! : positions[i]!) * scale,
      y = (axis < 0 ? project(positions, i, frame.up) : axis === 1 ? -positions[i + 2]! : positions[i + 1]!) * scale
    points[i] = roundPixel(unit * (x + offsetX))
    points[i + 1] = roundPixel(unit * (y + offsetY))
    points[i + 2] = axis < 0 ? project(positions, i, frame.front) : positions[i + axis]!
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
    drawTriangles(
      surface,
      view([], opposite, frame, frame),
      back!,
      undefined,
      undefined,
      oppositeExit,
      undefined,
      oppositeFaces,
    )
    back = oppositeExit = undefined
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
    if (!area || (area < 0 && !back && !exit)) continue
    const sign = area > 0 ? 1 : -1,
      target = area > 0 ? depths : back!,
      z = points[a + 2]!,
      zb = points[b + 2]! - z,
      zc = points[c + 2]! - z
    const dx = start * unit - x,
      step = area < 0 && !flipY ? -1 : 1
    for (let row = bottom; row <= top; row++) {
      const dy = row * unit - y
      // Fixed-point edge functions remain exact integers through a 4096-pixel picture.
      let u = dx * cy - dy * cx,
        v = dy * bx - dx * by
      const base = (area < 0 && flipY ? height - 1 - row : row) * width
      let pixel = base + (step < 0 ? width - 1 - start : start)
      for (let column = start; column <= end; column++, pixel += step, u += unit * cy, v -= unit * by) {
        if (u * sign < 0 || v * sign < 0 || (u + v - area) * sign > 0) continue
        const depth = sign * (z + (zb * u + zc * v) / area)
        if (target && depth > target[pixel]!) {
          target[pixel] = depth
          const ids = sign > 0 ? faces : oppositeFaces
          if (ids) ids[pixel] = (surface.first ?? 0) + i / 3
        }
        const exits = sign > 0 ? oppositeExit : exit
        if (exits) {
          const other = (flipY ? height - 1 - row : row) * width + (flipY ? column : width - 1 - column)
          const at = sign > 0 ? other : row * width + column
          exits[at] = Math.max(exits[at]!, -depth)
        }
      }
    }
  }
}
