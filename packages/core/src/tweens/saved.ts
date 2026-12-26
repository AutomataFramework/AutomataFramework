import type { Entity } from 'koota'
import type { SimulationState } from '../engine/types.ts'
import type { TweenItem, TweenState } from '../numbers/tween-items.ts'
import { type SimulationHost, existingWorld } from '../world/host.ts'
import { type Entities, entitiesOf, restore, snapshot } from '../snapshot/snapshot.ts'

type Tweened = Pick<SimulationState, 'tweens' | 'scenes' | 'shared'>

function renumber({ next, tweens, timelines }: TweenState, numberOf: (entity: number) => number): TweenState {
  const moved = <Item extends Pick<TweenItem, 'target'>>(item: Item): Item =>
    'entity' in item.target ? { ...item, target: { ...item.target, entity: numberOf(item.target.entity) } } : item
  return {
    next,
    tweens: tweens.map(moved),
    timelines: timelines.map((timeline) => ({
      ...timeline,
      tracks: timeline.tracks.map((track) => ({ ...track, tween: moved(track.tween) })),
    })),
  }
}

/**
 * The JSON form of a state. Entities join it only when there are any. A tween names its entity by the place in that
 * list, because Koota's own number changes with the world slot and with a load.
 */
export function savedState<State extends object>(
  state: State & Tweened,
  own: SimulationHost,
): State & { entities?: Entities } {
  const world = existingWorld(own)
  const list = world ? entitiesOf(world) : []
  const saved: State & Tweened & { entities?: Entities } = { ...state }
  if (state.tweens) saved.tweens = renumber(state.tweens, (entity) => list.indexOf(entity as Entity))
  if (world && list.length) saved.entities = snapshot(world, own.plan?.traits)
  return saved
}

/** Puts the entities back and gives the rest of the state, or names what this game no longer has. */
export function loadedState({ entities = [], ...rest }: Tweened & { entities?: Entities }, own: SimulationHost) {
  const { plan } = own
  for (const name of Object.keys(rest.shared ?? {}))
    if (name.includes(':') && !plan?.hasStore?.(name)) return { ok: false as const, missing: name }
  const missing = rest.scenes?.find(({ scene }) => plan?.scenes?.has(scene) === false)?.scene
  if (missing !== undefined) return { ok: false as const, missing }
  if (entities.length || existingWorld(own)) {
    const back = restore(own.world, entities, plan?.traits)
    if (!back.ok) return back
  }
  const list = entities.length ? entitiesOf(own.world) : []
  if (rest.tweens) rest.tweens = renumber(rest.tweens, (entity) => list[entity] ?? -1)
  return { ok: true as const, state: rest }
}
