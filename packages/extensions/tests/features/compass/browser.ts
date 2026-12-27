import { createSimulationHost, faceFrom, takeFacing } from '@automataframework/core'
import { compassPlaces, flatPlace } from '../../../src/entries/goals.ts'

export function turns(headings: number[]) {
  using own = createSimulationHost()
  const position2D = flatPlace({ x: 3, y: 4, z: -7 })
  const gate = { id: 'gate', kind: 'goal', position2D: { x: 3, y: -12 } } as const
  return headings.map((degrees) => {
    faceFrom(own, { position2D, degrees })
    const facing = takeFacing(own)!
    const places = compassPlaces(facing, [gate])
    return { facing, gate: places.find((place) => place.id === 'gate') }
  })
}
