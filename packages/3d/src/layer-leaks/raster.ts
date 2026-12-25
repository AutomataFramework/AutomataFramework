import { cross3D, normalize3D, type Vector3D } from '@automataframework/core'

export type Surface = { positions: Float64Array; indices: number[]; layer: number }
export type Picture = { width: number; height: number }
const unit = 256
function camera(name: string, x: number, y: number, z: number) {
  const front = normalize3D({ x, y, z })
  const right = normalize3D({ x: z || (x ? 0 : 1), y: 0, z: -x })
  return { name, front, right, up: cross3D(front, right) }
}
export const directions = [
  camera('front', 0, 0, 1),
  camera('back', 0, 0, -1),
  camera('right', 1, 0, 0),
  camera('left', -1, 0, 0),
  camera('top', 0, 1, 0),
  camera('bottom', 0, -1, 0),
]
for (const x of [-1, 1])
  for (const y of [-1, 1])
    for (const z of [-1, 1])
      directions.push(
        camera([y > 0 ? 'top' : 'bottom', z > 0 ? 'front' : 'back', x > 0 ? 'right' : 'left'].join('-'), x, y, z),
      )

export function project(points: Float64Array, index: number, axis: Vector3D) {
  return points[index]! * axis.x + points[index + 1]! * axis.y + points[index + 2]! * axis.z
}
export function view(surfaces: Surface[], direction: (typeof directions)[number], { width, height }: Picture) {
  let left = Infinity,
    right = -Infinity,
    low = Infinity,
    high = -Infinity
  for (const { positions } of surfaces) {
    for (let i = 0; i < positions.length; i += 3) {
      const x = project(positions, i, direction.right),
        y = project(positions, i, direction.up)
      left = Math.min(left, x)
      right = Math.max(right, x)
      low = Math.min(low, y)
      high = Math.max(high, y)
    }
  }
  const spanX = Math.max(right - left, 1e-9),
    spanY = Math.max(high - low, 1e-9)
  const scale = Math.min((width - 2) / spanX, (height - 2) / spanY)
  const offsetX = (width - 1 - (left + right) * scale) / 2,
    offsetY = (height - 1 - (low + high) * scale) / 2
  function position(pixel: number, depth: number) {
    const x = ((pixel % width) - offsetX) / scale,
      y = (Math.floor(pixel / width) - offsetY) / scale
    const coordinate = (axis: keyof Vector3D) =>
      direction.right[axis] * x + direction.up[axis] * y + direction.front[axis] * depth
    return { x: coordinate('x'), y: coordinate('y'), z: coordinate('z') }
  }
  return { width, height, scale, offsetX, offsetY, position, ...direction }
}
export type View = ReturnType<typeof view>

export function drawTriangles(surface: Surface, frame: View, depths: Float64Array) {
  const { positions, indices } = surface
  const points = new Float64Array(positions.length)
  for (let i = 0; i < positions.length; i += 3) {
    points[i] = Math.round(unit * (project(positions, i, frame.right) * frame.scale + frame.offsetX))
    points[i + 1] = Math.round(unit * (project(positions, i, frame.up) * frame.scale + frame.offsetY))
    points[i + 2] = project(positions, i, frame.front)
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]! * 3,
      b = indices[i + 1]! * 3,
      c = indices[i + 2]! * 3
    const x = points[a]!,
      y = points[a + 1]!,
      z = points[a + 2]!
    const bx = points[b]! - x,
      by = points[b + 1]! - y,
      cx = points[c]! - x,
      cy = points[c + 1]! - y
    const area = bx * cy - by * cx
    if (area <= 0) continue
    const start = Math.ceil((x + Math.min(0, bx, cx)) / unit),
      end = Math.floor((x + Math.max(0, bx, cx)) / unit)
    const top = Math.floor((y + Math.max(0, by, cy)) / unit)
    for (let row = Math.ceil((y + Math.min(0, by, cy)) / unit); row <= top; row++) {
      const dy = row * unit - y
      for (let column = start; column <= end; column++) {
        const dx = column * unit - x
        const u = dx * cy - dy * cx,
          v = dy * bx - dx * by
        if (u < 0 || v < 0 || u + v > area) continue
        const depth = z + ((points[b + 2]! - z) * u + (points[c + 2]! - z) * v) / area
        const pixel = row * frame.width + column
        if (depth > depths[pixel]!) depths[pixel] = depth
      }
    }
  }
}
