import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'
import { clamp } from '../maths/numbers.ts'

export type Feedback =
  | { type: 'screen'; open: 'shop' | 'crafting'; id: string; player?: number }
  | { type: 'shake'; strength: number }
  | { type: 'flash'; strength: number }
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
export const hitFlash = (strength: number): void => feedback({ type: 'flash', strength })
export const rumble = (strength: number, milliseconds = 200): void =>
  feedback({ type: 'rumble', strength, milliseconds })
export const fade = (at: number, out: number, hold: number, durationIn: number): void =>
  feedback({ type: 'fade', at, out, hold, in: durationIn })
export const signpost = (words: string, at: number, ticks = 180): void => feedback({ type: 'sign', words, at, ticks })
export const death = (at: number, ticks = 150): void => feedback({ type: 'death', at, ticks })

/** Hand over the newest 64 requests since the last drain, in order. */
export const takeFeedback = (own: Context = context()): Feedback[] => queue(own).take()
