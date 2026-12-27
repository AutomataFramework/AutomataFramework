import type { Simulation } from '../engine/types.ts'
import { request } from '../events/effects.ts'
import { runOf, takeEffects } from '../simulation/run.ts'
import { playSound } from './position.ts'
import type { Place, Position } from '../view/stage.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'
import { clamp } from '../numbers/numbers.ts'

/** Describes a visual, tactile or HUD feedback request. */
export type Feedback =
  | { type: 'tip'; id: string; words: string; action?: string; at: number; player?: number }
  | { type: 'line'; speaker: string; words: string; at: number; ticks: number }
  | { type: 'hud'; name: string; held?: true; player?: number }
  | { type: 'screen'; open: string; id: string; player?: number }
  | { type: 'shake'; strength: number }
  | { type: 'kick'; strength: number; direction: readonly [number, number, number] }
  | { type: 'flash'; strength: number; from2D?: Vector2D }
  | (Position & { type: 'hit'; defeat?: boolean })
  | { type: 'rumble'; strength: number; milliseconds: number; phone?: false }
  | { type: 'fade'; at: number; out: number; hold: number; in: number }
  | { type: 'sign'; words: string; at: number; ticks: number }
  | { type: 'death'; at: number; ticks: number }

const feedbackQueue = request<{ tick: number | undefined; item: Feedback }>('feedback', {
  add(items, next) {
    const { item, tick } = next
    if (tick !== undefined && item.type !== 'rumble' && 'strength' in item) {
      const prior = items.findLast((other) => other.tick === tick && other.item.type === item.type)
      if (prior && 'strength' in prior.item) {
        if (item.strength > prior.item.strength) prior.item = item
        return
      }
    }
    if (items.length === 64) items.shift()
    items.push(next)
  },
})

/**
 * Presentation requests stay outside the saved state. All times except rumble duration are game ticks.
 * @param simulation - Simulation issuing feedback.
 * @param one - Feedback request.
 */
export function feedback(simulation: Simulation, one: Feedback): void {
  if (one.type === 'screen' && runOf(simulation).own.replaying) return
  const item = { ...one }
  if ('strength' in item) {
    if (!(item.strength > 0)) return
    item.strength = clamp(item.strength)
  }
  if (item.type === 'rumble') item.milliseconds = clamp(Math.round(item.milliseconds) || 1, 1, 1000)
  const tick = runOf(simulation).inTick() ? simulation.state.tick : undefined
  simulation.emit(feedbackQueue, { tick, item })
}

/**
 * Requests a screen shake.
 * @param simulation - Simulation issuing feedback.
 * @param strength - Shake intensity.
 */
export const shake = (simulation: Simulation, strength: number): void =>
  feedback(simulation, { type: 'shake', strength })
/**
 * Requests a hit flash with an optional direction.
 * @param simulation - Simulation issuing feedback.
 * @param strength - Flash intensity.
 * @param from2D - Direction of the incoming hit.
 */
export const hitFlash = (simulation: Simulation, strength: number, from2D?: Vector2D): void =>
  feedback(simulation, { type: 'flash', strength, ...(from2D && { from2D: { ...from2D } }) })
/**
 * Marks an impact at a game position.
 * @param simulation - Simulation issuing feedback.
 * @param place - Impact location.
 * @param options - Marker settings.
 */
export function hitMark(
  simulation: Simulation,
  place: Place,
  options: { defeat?: boolean; sound?: string } = {},
): void {
  const position = 'z' in place ? { position3D: { ...place } } : { position2D: { ...place } }
  feedback(simulation, { type: 'hit', ...position, ...(options.defeat && { defeat: true }) })
  if (options.sound) playSound(simulation, options.sound, position)
}
/**
 * Requests vibration with an intensity and duration.
 * @param simulation - Simulation issuing feedback.
 * @param strength - Vibration intensity.
 * @param milliseconds - Duration in milliseconds.
 */
export const rumble = (simulation: Simulation, strength: number, milliseconds = 200): void =>
  feedback(simulation, { type: 'rumble', strength, milliseconds })
/**
 * Schedules a fade out, hold and fade in.
 * @param simulation - Simulation issuing feedback.
 * @param at - Starting tick.
 * @param out - Fade-out duration.
 * @param hold - Time to hold.
 * @param durationIn - Fade-in duration.
 */
export const fade = (simulation: Simulation, at: number, out: number, hold: number, durationIn: number): void =>
  feedback(simulation, { type: 'fade', at, out, hold, in: durationIn })
/**
 * Shows a timed sign with a message.
 * @param simulation - Simulation issuing feedback.
 * @param words - Sign text.
 * @param at - Starting tick.
 * @param ticks - Display duration in ticks.
 */
export const signpost = (simulation: Simulation, words: string, at: number, ticks = 180): void =>
  feedback(simulation, { type: 'sign', words, at, ticks })
/**
 * Schedules timed death feedback.
 * @param simulation - Simulation issuing feedback.
 * @param at - Starting tick.
 * @param ticks - Duration in ticks.
 */
export const death = (simulation: Simulation, at: number, ticks = 150): void =>
  feedback(simulation, { type: 'death', at, ticks })

/**
 * Collects pending feedback requests.
 * @param simulation - Simulation holding the requests.
 */
export function takeFeedback(simulation: Simulation | undefined): Feedback[] {
  return simulation ? takeEffects(simulation, feedbackQueue).map(({ item }) => item) : []
}
