// Reads the game's hints for the buttons (step 10a): the newest tick's list, taken once a tick and kept, so a frame
// with no step draws the same list again; how long `next` is held; and a game place's place on the page (step 10c's
// view: the picture's corner on the page, the view's corner in the game and its scale).
import { simulationOf, type Hint, heldTicks, takeHints } from '@automataframework/core'
import type { Host } from '../host/host.ts'

/** What one frame reads: the tick the list is from, the list, `next`'s held ticks, and a game place to the page. */
export type HintsNow = { tick: number; list: Hint[]; nextHeld: number; toPage: Host['hints']['toPage'] }

/** A reader over the host's hints: call it once a frame. */
export function hintsReader(from: Host['hints']): () => HintsNow {
  let kept = { tick: -1, list: [] as Hint[] }
  return () => {
    const tick = from.tick()
    const simulation = simulationOf(from.own)
    if (tick !== kept.tick) kept = { tick, list: takeHints(simulation) }
    return { ...kept, nextHeld: simulation ? heldTicks(simulation, 'next') : 0, toPage: from.toPage }
  }
}
