import { feedback } from '../haptics/feedback.ts'
import { type Context, context, partOf } from '../context/context.ts'
import type { Vector3D } from '../maths/vector-3d.ts'
import type { Vector2D } from '../maths/vector-2d.ts'

import type { Place, Position } from '../stage/stage.ts'

/**
 * One thing the player can do nearby, as the shell draws it: `label` is a message name (the button's word), `at` the
 * thing's place in the game's own size (its marker goes there), `thing` a message name read aloud for the thing, `hold`
 * a share from 0 to 1 that fills the ring, `lit` true on the one that `use` would do now. Hints with the same `at` are
 * one thing. `box` gives its drawn size in game units, centred on `at` unless you give its top left corner.
 * Without a box the shell reserves 22 screen pixels each way from the marker.
 */
export type Hint = {
  label: string
  at: Place
  box?: { width: number; height: number; x?: number; y?: number }
  thing?: string
  hold?: number
  lit?: boolean
}

/** How long `next` is held, in ticks (0.4 s), before it jumps to the next thing in reach. */
export const nextHoldTicks = 24
/** The most hints kept for one tick, so a game in Node or a replay, which nobody takes from, cannot fill memory. */
const most = 32

// The list belongs to one tick: `setInputs` makes a new `presses` every tick (a held feed hands every tick the same
// inputs object, so that cannot tell the ticks apart).
type Asked = { tick: Context['presses'] | undefined; items: Hint[] }
const key = Symbol('hints')
const asked = (own: Context): Asked => partOf<Asked>(key, () => ({ tick: undefined, items: [] }), own)

/**
 * Asks the shell for one button this tick (Event Queue, as `popup`). A game calls it on every tick, once for each thing
 * it can do nearby, in its own order: the nearest thing first, each thing's actions together. It writes only to the
 * context, so the state, its hash and replays are the same with or without it.
 */
export function hint(one: Hint): void {
  const own = context()
  const list = asked(own)
  // A list from an earlier tick that nobody took is old, so it starts again.
  if (list.tick !== own.presses) [list.tick, list.items] = [own.presses, []]
  if (list.items.length < most) list.items.push({ ...one })
}

/**
 * Hands over the newest tick's hints and forgets them: none when that tick asked for none, whatever an older tick
 * asked. With none marked `lit`, the first is.
 */
export function takeHints(own: Context = context()): Hint[] {
  const list = asked(own)
  const items = list.tick === own.presses ? list.items : []
  list.items = []
  const [first] = items
  if (first && !items.some((one) => one.lit)) items[0] = { ...first, lit: true }
  return items
}

/**
 * Which hint is lit after this tick (Tap Next, hold Next). `lit` is the game's own number, `counts` how many actions
 * each thing in reach has, in order. The tick `next` goes down lights the next one, round again; the one tick it has
 * been held `nextHoldTicks` jumps to the first action of the thing after the one lit when the press began. Every other
 * tick gives `lit` back.
 */
export function nextLit(lit: number, counts: readonly number[], pressed: boolean, held: number): number {
  const total = counts.reduce((sum, count) => sum + count, 0)
  if (total === 0) return lit
  if (pressed) return (lit + 1) % total
  if (held !== nextHoldTicks || counts.length < 2) return lit
  // The down tick moved `lit` on by one, so the press began on the one before it.
  const began = (lit - 1 + total) % total
  let start = 0
  for (const [index, count] of counts.entries()) {
    if (began < start + count) return index + 1 < counts.length ? start + count : 0
    start += count
  }
  return lit
}

type Mark = { kind: 'goal' | 'player'; label?: string }
export type Marker = Mark & { position2D: Vector2D; position3D?: Vector3D }
const markers = Symbol('markers')
const markersOf = (own: Context) => partOf(markers, () => ({ tick: own.presses, items: [] as Marker[] }), own)

export function marker(one: Marker | (Mark & Position)): void {
  const own = context()
  const list = markersOf(own)
  if (list.tick !== own.presses) [list.tick, list.items] = [own.presses, []]
  if (list.items.length >= 16) return
  if (one.position3D) {
    const position3D = { ...one.position3D }
    // The minimap still reads a planar position. Stage readers use the full place.
    list.items.push({ ...one, position3D, position2D: { x: position3D.x, y: position3D.z } })
  } else list.items.push({ ...one, position2D: { ...one.position2D } })
}

export function takeMarkers(own: Context = context()): Marker[] {
  const list = markersOf(own)
  const items = list.tick === own.presses ? list.items : []
  list.items = []
  return items
}

export function hudEvent(name: string, player?: number): void {
  feedback({ type: 'hud', name, ...(player !== undefined && { player }) })
}

export function hudWhile(name: string, player?: number): void {
  feedback({ type: 'hud', name, held: true, ...(player !== undefined && { player }) })
}

export function inReach(own: Context = context()): boolean {
  const list = asked(own)
  return list.tick === own.presses && list.items.length > 0
}
