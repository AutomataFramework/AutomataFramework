import { playSound } from '../audio/position.ts'
import type { Place, Position } from '../stage/stage.ts'
import type { Vector2D } from '../maths/vector-2d.ts'
import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'
import { clamp } from '../maths/numbers.ts'

export type Feedback =
  | { type: 'tip'; id: string; words: string; action?: string; at: number; player?: number }
  | { type: 'line'; speaker: string; words: string; at: number; ticks: number }
  | { type: 'hud'; name: string; held?: true; player?: number }
  | { type: 'screen'; open: string; id: string; player?: number }
  | { type: 'shake'; strength: number }
  | { type: 'flash'; strength: number; from2D?: Vector2D }
  | (Position & { type: 'hit'; defeat?: boolean })
  | { type: 'rumble'; strength: number; milliseconds: number }
  | { type: 'fade'; at: number; out: number; hold: number; in: number }
  | { type: 'sign'; words: string; at: number; ticks: number }
  | { type: 'death'; at: number; ticks: number }

const key = Symbol('feedback')
const queue = (own: Context) => partOf(key, () => boundedQueue<Feedback>(64), own)

/** Presentation requests stay outside the saved state. All times except rumble duration are game ticks. */
export function feedback(one: Feedback): void {
  if (one.type === 'screen' && context().replaying) return
  const item = { ...one }
  if ('strength' in item) {
    if (!(item.strength > 0)) return
    item.strength = clamp(item.strength)
  }
  if (item.type === 'rumble') item.milliseconds = clamp(Math.round(item.milliseconds) || 1, 1, 1000)
  queue(context()).push(item)
}

export const shake = (strength: number): void => feedback({ type: 'shake', strength })
export const hitFlash = (strength: number, from2D?: Vector2D): void =>
  feedback({ type: 'flash', strength, ...(from2D && { from2D: { ...from2D } }) })
export function hitMark(place: Place, options: { defeat?: boolean; sound?: string } = {}): void {
  const position = 'z' in place ? { position3D: { ...place } } : { position2D: { ...place } }
  feedback({ type: 'hit', ...position, ...(options.defeat && { defeat: true }) })
  if (options.sound) playSound(options.sound, position)
}
export const rumble = (strength: number, milliseconds = 200): void =>
  feedback({ type: 'rumble', strength, milliseconds })
export const fade = (at: number, out: number, hold: number, durationIn: number): void =>
  feedback({ type: 'fade', at, out, hold, in: durationIn })
export const signpost = (words: string, at: number, ticks = 180): void => feedback({ type: 'sign', words, at, ticks })
export const death = (at: number, ticks = 150): void => feedback({ type: 'death', at, ticks })

/** Hand over the newest 64 requests since the last drain, in order. */
export const takeFeedback = (own: Context = context()): Feedback[] => queue(own).take()
