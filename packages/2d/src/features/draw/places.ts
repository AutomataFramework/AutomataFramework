import {
  type Context,
  type Entity,
  type State,
  beforeStep,
  context,
  entitiesOf,
  partOf,
  position2D,
  stepShare,
} from '@automataframework/core'

/** Where a thing is drawn: its place, and its picture's turn where it has one. */
type Place = { x: number; y: number; rotation: number | undefined }
/** Where each thing was a tick ago (Double Buffer), the tick that was, and the state it belonged to. */
type Noted = { tick: number; restarts: number; places: Map<Entity, Place> }

const key = Symbol('places a tick ago 2D')
const notedOf = (own: Context): Noted => partOf<Noted>(key, () => ({ tick: -1, restarts: -1, places: new Map() }), own)

/**
 * Notes, before each step of the running game, where each thing with a `position2D` is and how its picture is turned
 * (`rotationOf`). Only these notes are written: never the state. Gives back the call that stops it and forgets them.
 */
export function notePlaces2D(rotationOf: (entity: Entity) => number | undefined, own: Context = context()): () => void {
  const off = beforeStep((state: State<unknown>) => {
    const noted = notedOf(own)
    noted.tick = state.tick
    noted.restarts = own.restarts
    noted.places.clear()
    for (const entity of entitiesOf(state.world)) {
      const at = entity.get(position2D)
      if (at !== undefined) noted.places.set(entity, { x: at.x, y: at.y, rotation: rotationOf(entity) })
    }
  }, own)
  return () => {
    off()
    own.parts.delete(key)
  }
}

const fullTurn = Math.PI * 2
/** From `from` toward `to` by `share`, the short way round. */
const turnBetween = (from: number, to: number, share: number): number =>
  from + (((((to - from) % fullTurn) + fullTurn * 1.5) % fullTurn) - Math.PI) * share

/**
 * Where to draw `entity` this frame: between its place a tick ago and `now` by `stepShare()`, but only when the state
 * is one tick on from the noted one and is the same state (not made new or put back since), and the thing was there.
 * Otherwise where it is now, so a new thing, a new game, a load and a jump are never slid.
 */
export function drawnPlace2D(state: State<unknown>, entity: Entity, now: Place): Place {
  const own = context()
  const share = stepShare()
  const noted = notedOf(own)
  const was = noted.places.get(entity)
  if (share >= 1 || was === undefined || state.tick !== noted.tick + 1 || own.restarts !== noted.restarts) return now
  return {
    x: was.x + (now.x - was.x) * share,
    y: was.y + (now.y - was.y) * share,
    rotation:
      now.rotation === undefined || was.rotation === undefined
        ? now.rotation
        : turnBetween(was.rotation, now.rotation, share),
  }
}
