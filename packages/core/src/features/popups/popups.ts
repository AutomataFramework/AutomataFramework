import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'

export type Popup = { word: string; player?: number }

const key = Symbol('popups')
const popups = (own: Context) => partOf(key, () => boundedQueue<Popup>(16), own)

/** Queue a message once per player between reads. Omit the player to address everyone. */
export function popup(word: string, { player }: { player?: number } = {}): void {
  const own = popups(context())
  if (own.some((item) => item.word === word && item.player === player)) return
  own.push(player === undefined ? { word } : { word, player })
}

/** Drain the queue with the intended player for each message. */
export function takePopupDetails(own: Context = context()): Popup[] {
  return popups(own).take()
}

/** Drain the same queue for callers that only show the words. */
export function takePopups(own: Context = context()): string[] {
  return takePopupDetails(own).map(({ word }) => word)
}
