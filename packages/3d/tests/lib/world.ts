import { length3D, subtract3D, type Vector3D, type WorldHit3D, type WorldQuery3D } from '@automataframework/core'

type Box = { body: string; layer: string; low3D: Vector3D; high3D: Vector3D }
const axes = ['x', 'y', 'z'] as const

// Expand each face by the ball radius. The camera fixtures cross faces away from corners.
function cast(box: Box, from3D: Vector3D, move3D: Vector3D, radius: number): WorldHit3D | null {
  let enter = 0
  let leave = 1
  let normal3D = { x: 0, y: 0, z: 0 }
  for (const axis of axes) {
    const low = box.low3D[axis] - radius - from3D[axis]
    const high = box.high3D[axis] + radius - from3D[axis]
    const step = move3D[axis]
    if (!step) {
      if (low > 0 || high < 0) return null
      continue
    }
    const start = (step > 0 ? low : high) / step
    if (start > enter) {
      enter = start
      normal3D = { x: 0, y: 0, z: 0 }
      normal3D[axis] = -Math.sign(step)
    }
    leave = Math.min(leave, (step > 0 ? high : low) / step)
    if (enter > leave) return null
  }
  const position3D = {
    x: from3D.x + move3D.x * enter,
    y: from3D.y + move3D.y * enter,
    z: from3D.z + move3D.z * enter,
  }
  return { body: box.body, ground: box.layer, distance: length3D(move3D) * enter, position3D, normal3D }
}

export function world3D(boxes: Box[]): WorldQuery3D {
  const sweep: WorldQuery3D['sweep'] = (from3D, to3D, radius, ask) => {
    const move3D = subtract3D(to3D, from3D)
    let nearest: WorldHit3D | null = null
    for (const box of boxes) {
      if (ask?.skip?.includes(box.body) || (ask?.mask && !ask.mask.includes(box.layer))) continue
      const hit = cast(box, from3D, move3D, radius)
      if (hit && (!nearest || hit.distance < nearest.distance)) nearest = hit
    }
    return nearest
  }
  return {
    sweep,
    sight: (from3D, to3D, ask) => sweep(from3D, to3D, 0, ask),
    ground: (from3D, reach, ask) => sweep(from3D, { ...from3D, y: from3D.y - reach }, 0, ask),
    areasAt: () => [],
  }
}

export function wall(body: string, z: number, layer = 'world'): Box {
  return { body, layer, low3D: { x: -20, y: -2, z }, high3D: { x: 20, y: 2, z: z + 1 } }
}
