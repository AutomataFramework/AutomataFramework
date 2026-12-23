import { type Entity, lerp2D, position2D } from '@automataframework/core'

type Run = { readonly state: { readonly tick: number } }
type Point = { readonly x: number; readonly y: number; readonly rotation?: number }
export type Drawn2D = Entity | Point

// A frame can be drawn several times in one tick. Only finished positions become the next tick's starting points.
export function positions2D() {
  let run: Run | undefined
  let tick = -1
  let previous = new Map<Drawn2D, Point>()
  let current = new Map<Drawn2D, Point>()
  return {
    begin(simulation?: Run) {
      const next = simulation?.state.tick ?? -1
      if (simulation !== run || next !== tick) {
        const spare = previous
        previous = current
        current = spare
        if (simulation !== run || next !== tick + 1) previous.clear()
        run = simulation
        tick = next
      }
      current.clear()
    },
    place(thing: Drawn2D, progress: number): Point {
      const point: Point | undefined = typeof thing === 'number' ? thing.get(position2D) : thing
      if (!point) throw Error('Add position2D to the entity before drawing it.')
      const { x, y, rotation = 0 } = point
      current.set(thing, { x, y, rotation })
      const from = previous.get(thing)
      if (!from || progress === 1) return point
      const start = from.rotation ?? 0
      const turn = rotation - start
      return {
        ...lerp2D(from, point, progress),
        rotation: start + progress * Math.atan2(Math.sin(turn), Math.cos(turn)),
      }
    },
  }
}
