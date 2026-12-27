import type { Simulation } from '../engine/types.ts'
import { request } from '../events/effects.ts'
import { takeEffects, runOf } from '../simulation/run.ts'
import { feedback } from './player-feedback.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'

import type { Place, Position } from '../view/stage.ts'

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

const hints = request<Hint>('hints', {
  tick: true,
  add(items, item) {
    if (items.length < most) items.push(item)
  },
})

/** Mark an available action near an object for this tick.
 * @param simulation - Running game.
 * @param one - Action label, position and optional progress.
 * @example `hint(simulation, { label: 'collect', at: coin })`
 */
export function hint(simulation: Simulation, one: Hint): void {
  simulation.emit(hints, { ...one })
}

export function takeHints(simulation: Simulation | undefined): Hint[] {
  const items = simulation ? takeEffects(simulation, hints) : []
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
const markers = request<Marker>('markers', {
  tick: true,
  add(items, item) {
    if (items.length < 16) items.push(item)
  },
})

export function marker(simulation: Simulation, one: Marker | (Mark & Position)): void {
  if (one.position3D) {
    const position3D = { ...one.position3D }
    // The minimap still reads a planar position. Stage readers use the full place.
    simulation.emit(markers, { ...one, position3D, position2D: { x: position3D.x, y: position3D.z } })
  } else simulation.emit(markers, { ...one, position2D: { ...one.position2D } })
}

export function takeMarkers(simulation: Simulation | undefined): Marker[] {
  return simulation ? takeEffects(simulation, markers) : []
}

export function hudEvent(simulation: Simulation, name: string, player?: number): void {
  feedback(simulation, { type: 'hud', name, ...(player !== undefined && { player }) })
}

export function hudWhile(simulation: Simulation, name: string, player?: number): void {
  feedback(simulation, { type: 'hud', name, held: true, ...(player !== undefined && { player }) })
}

export function inReach(simulation: Simulation): boolean {
  return runOf(simulation).has(hints)
}
