import { type Context, partOf } from '../context/context.ts'
import type { Vector2D } from '../maths/vector-2d.ts'

export type Facing = { position2D: Vector2D; degrees: number }

const key = Symbol('facing')
const view = (own?: Context) => partOf(key, (): { current?: Facing } => ({}), own)

export function faceFrom({ position2D, degrees }: Facing, own?: Context): void {
  view(own).current = { position2D: { ...position2D }, degrees }
}

export function takeFacing(own?: Context): Facing | undefined {
  return view(own).current
}
