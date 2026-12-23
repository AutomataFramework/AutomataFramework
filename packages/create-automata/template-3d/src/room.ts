import type { Simulation } from '@automataframework/core'
import { length3D, subtract3D, type Vector3D, type WorldQuery3D } from '@automataframework/core'

type Court = { floor: number; loop2D: [number, number][] }

// The starter has one rectangular, open-air court. Sweep against its four walls and floor.
export function roomQuery(simulation: Simulation): WorldQuery3D {
  const sweep: WorldQuery3D['sweep'] = (from, to, radius, ask) => {
    if (ask?.mask && !ask.mask.includes('world')) return null
    if (ask?.skip?.includes('court')) return null
    const { floor, loop2D } = simulation.content<{ sectors: Court[] }>('sectors3D', 'room').sectors[0]!
    const delta = subtract3D(to, from)
    let fraction = Infinity
    let normal3D: Vector3D = { x: 0, y: 0, z: 0 }
    function plane(axis: keyof Vector3D, boundary: number, sign: number) {
      if (delta[axis] * sign >= 0) return
      const time = (boundary + sign * radius - from[axis]) / delta[axis]
      if (time < fraction) {
        fraction = Math.max(0, time)
        normal3D = { x: 0, y: 0, z: 0, [axis]: sign }
      }
    }
    plane('y', floor, 1)
    for (const axis of ['x', 'z'] as const) {
      const coordinates = loop2D.map((point) => point[axis === 'x' ? 0 : 1])
      plane(axis, Math.min(...coordinates), 1)
      plane(axis, Math.max(...coordinates), -1)
    }
    if (fraction > 1) return null
    const position3D = {
      x: from.x + fraction * delta.x,
      y: from.y + fraction * delta.y,
      z: from.z + fraction * delta.z,
    }
    return { body: 'court', ground: 'cobble', distance: length3D(delta) * fraction, position3D, normal3D }
  }

  return {
    sweep,
    ground: (from, reach, ask) => sweep(from, { ...from, y: from.y - reach }, 0, ask),
    sight: (from, to, ask) => sweep(from, to, 0, ask),
    areasAt: () => [],
  }
}
