import type { MapFloor, MapSegment } from '../../map-geometry/geometry.ts'

function segments(lines: readonly MapSegment[]) {
  return lines.map(({ a2D, b2D }) => `M${a2D.x} ${a2D.y}L${b2D.x} ${b2D.y}`).join('')
}

function build(floor: MapFloor) {
  const areas = { floor: '', solid: '' }
  for (const { kind, loops2D } of floor.areas) {
    for (const loop of loops2D) areas[kind] += 'M' + loop.map(({ x, y }) => x + ' ' + y).join('L') + 'Z'
  }
  return Object.entries({
    ...areas,
    wall: segments(floor.walls2D),
    door: segments(floor.doors2D),
    line: segments(floor.lines2D),
  }).filter(([, path]) => path.length)
}

const cache = new WeakMap<MapFloor, ReturnType<typeof build>>()

export function floorPaths(floor: MapFloor) {
  const saved = cache.get(floor)
  if (saved) return saved
  const paths = build(floor)
  cache.set(floor, paths)
  return paths
}
