import { cross, normalize3D, type Vector3D } from '@automataframework/core'

export type Surface = { positions: Float64Array; indices: number[]; layer: number; first?: number; moved?: boolean }
export type Picture = { width: number; height: number }
function camera(name: string, x: number, y: number, z: number) {
  const front = normalize3D({ x, y, z })
  const right = normalize3D({ x: z || (x ? 0 : 1), y: 0, z: -x })
  return { name, front, right, up: cross(front, right) }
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

export const pairs = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 13],
  [7, 12],
  [8, 11],
  [9, 10],
] as const

// For nonnegative pixel and depth coordinates, only the predecessor of 0.5
// can round up across an integer during the addition.
export function roundPixel(value: number) {
  return value >= 1 && value < 2147483647 ? (value + 0.5) | 0 : Math.round(value)
}
export function project(points: Float64Array, index: number, axis: Vector3D) {
  return points[index]! * axis.x + points[index + 1]! * axis.y + points[index + 2]! * axis.z
}
export function view(
  surfaces: Surface[],
  direction: (typeof directions)[number],
  { width, height }: Picture,
  opposite?: View,
): View {
  const flipY = !!direction.front.y && !direction.front.x
  const bounds = opposite ? undefined : measure(surfaces, direction, width, height)
  const scale = opposite?.scale ?? bounds!.scale
  const offsetX = opposite ? (flipY ? opposite.offsetX : opposite.reverseX) : bounds!.offsetX
  const offsetY = opposite ? (flipY ? opposite.reverseY : opposite.offsetY) : bounds!.offsetY
  const reverseX = bounds?.reverseX ?? opposite!.offsetX,
    reverseY = bounds?.reverseY ?? opposite!.offsetY
  function position(pixel: number, depth: number) {
    const x = ((pixel % width) - offsetX) / scale,
      y = (Math.floor(pixel / width) - offsetY) / scale
    const coordinate = (axis: keyof Vector3D) =>
      direction.right[axis] * x + direction.up[axis] * y + direction.front[axis] * depth
    return { x: coordinate('x'), y: coordinate('y'), z: coordinate('z') }
  }
  return { width, height, scale, offsetX, offsetY, reverseX, reverseY, position, ...direction }
}
export type View = Picture &
  (typeof directions)[number] &
  ReturnType<typeof measure> & { position: (pixel: number, depth: number) => Vector3D }
function measure(surfaces: Surface[], direction: (typeof directions)[number], width: number, height: number) {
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
  return {
    scale,
    offsetX,
    offsetY,
    reverseX: (width - 1 + (left + right) * scale) / 2,
    reverseY: (height - 1 + (low + high) * scale) / 2,
  }
}
