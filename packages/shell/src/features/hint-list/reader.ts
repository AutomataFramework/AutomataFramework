// Reads the game's hints for the buttons (step 10a): the newest tick's list, taken once a tick and kept, so a frame
// with no step draws the same list again; how long `next` is held; and a game place's place on the page (step 10c's
// view: the picture's corner on the page, the view's corner in the game and its scale).
import { type Hint, heldTicks, provide, takeHints } from '@automataframework/core'
import type { Host } from '../host/host.ts'

/** What one frame reads: the tick the list is from, the list, `next`'s held ticks, and a game place to the page. */
export type HintsNow = { tick: number; list: Hint[]; nextHeld: number; toPage(at: Hint['at']): [number, number] }

/** A reader over the host's hints: call it once a frame. */
export function hintsReader(from: Host['hints']): () => HintsNow {
  let kept = { tick: -1, list: [] as Hint[] }
  return () => {
    const tick = from.tick()
    if (tick !== kept.tick) kept = { tick, list: takeHints(from.own) }
    const { scale, canvas, view } = from.view()
    const toPage = (at: Hint['at']): [number, number] => [
      canvas.left + (at.x - view.left) * scale,
      canvas.top + (at.y - view.top) * scale,
    ]
    return { ...kept, nextHeld: provide(from.own, () => heldTicks('next')), toPage }
  }
}
