import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'

export type Popup = { word: string; player?: number; icon?: string; count?: number; fills?: Record<string, string> }

const key = Symbol('popups')
const popups = (own: Context) => partOf(key, () => boundedQueue<Popup>(16), own)

/** Queue a message once per player between reads. Omit the player to address everyone. */
export function popup(word: string, { player }: { player?: number } = {}): void {
  const own = popups(context())
  if (own.some((item) => item.count === undefined && item.word === word && item.player === player)) return
  own.push(player === undefined ? { word } : { word, player })
}

/** Combine repeated notices between reads without merging them with plain pop-ups. */
export function notice(
  word: string,
  {
    icon,
    count = 1,
    fills,
    player,
  }: {
    icon?: string | undefined
    count?: number | undefined
    fills?: Record<string, string> | undefined
    player?: number | undefined
  } = {},
): void {
  const queue = popups(context())
  const existing = queue.find(
    (item) => item.count !== undefined && item.word === word && item.icon === icon && item.player === player,
  )
  if (existing) existing.count = (existing.count ?? 0) + count
  else {
    const item: Popup = { word, count }
    if (player !== undefined) item.player = player
    if (icon !== undefined) item.icon = icon
    if (fills) item.fills = { ...fills }
    queue.push(item)
  }
}

/** Drain the queue with the intended player for each message. */
export function takePopupDetails(own: Context = context()): Popup[] {
  return popups(own).take()
}

/** Drain the same queue for callers that only show the words. */
export function takePopups(own: Context = context()): string[] {
  return takePopupDetails(own).map(({ word }) => word)
}
