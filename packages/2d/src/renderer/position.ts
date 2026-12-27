import { type Entity, type Renderer, feelTarget, lerp, lerp2D, position2D } from '@automataframework/core'

type Transform = { readonly rotation?: number; readonly scale?: number }
type Point = Transform & { readonly x: number; readonly y: number }
/** Supplies a sprite's placement through an entity or an explicit point. */
export type Drawn2D = Entity | Point

function pointOf(thing: Drawn2D): Point | undefined {
  return typeof thing === 'number' ? thing.get(position2D) : thing
}

type Source = { thing: Drawn2D; options?: Transform | (() => Transform | undefined) }
function copy({ thing, options }: Source) {
  const point = pointOf(thing)
  if (!point) return
  const transform = typeof options === 'function' ? options() : options
  return {
    x: point.x,
    y: point.y,
    rotation: transform?.rotation ?? point.rotation ?? 0,
    scale: transform?.scale ?? point.scale ?? 1,
  }
}
const sprite = (source: Source) => copy(source)

export function placeOf(renderer: Renderer, thing: Drawn2D, options?: Source['options']) {
  const source = options ? { thing, options } : { thing }
  const point = copy(source)
  if (!point) throw Error('Add position2D to the entity before drawing it.')
  const detached = typeof options === 'object' && (options.rotation !== undefined || options.scale !== undefined)
  const from = renderer.previous(
    source,
    options ? sprite : copy,
    thing,
    detached ? 'frame' : 'live',
    typeof thing === 'object'
      ? { value: thing, replace: (value) => ({ ...source, thing: value as Point }) }
      : undefined,
  )
  const progress = renderer.tickProgress
  const feel = feelTarget(renderer, thing)
  if (!from || progress === 1) return { ...point, feel }
  const turn = point.rotation - from.rotation
  return {
    feel,
    ...lerp2D(from, point, progress),
    rotation: from.rotation + progress * Math.atan2(Math.sin(turn), Math.cos(turn)),
    scale: lerp(from.scale, point.scale, progress),
  }
}
