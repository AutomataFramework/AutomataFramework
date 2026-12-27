import { type EaseName, tween } from './eases.ts'
import { clamp } from './numbers.ts'

/** Identifies the value animated by a tween. */
export type TweenTarget =
  /** A path from the game's shared things, such as `['yard', 'player', 'x']`. */
  { game: readonly string[] } | { entity: number; trait: string; field: string }
/** Describes one interpolated change. */
export type TweenItem = {
  id: string
  target: TweenTarget
  from: number
  to: number
  /** The game tick it starts on. */
  start: number
  ticks: number
  ease: EaseName
  /** `times` more plays after the first. With `mirror`, every second play runs backwards. */
  repeat?: { times: number; mirror: boolean }
}
/** Schedules tweens and markers relative to a timeline start. */
export type TimelineItem = {
  id: string
  start: number
  /** `at` counts ticks from the start of the timeline. */
  tracks: readonly { at: number; tween: Omit<TweenItem, 'id' | 'start'> }[]
  markers: readonly { at: number; name: string }[]
}
/** Stores progress through active tweens. */
export type TweenState = { next: number; tweens: TweenItem[]; timelines: TimelineItem[] }

type Moving = Omit<TweenItem, 'id'>

export const tweenEnd = ({ start, ticks, repeat }: Pick<Moving, 'start' | 'ticks' | 'repeat'>) =>
  start + ticks * ((repeat?.times ?? 0) + 1)

/** A function of the tick alone, so that a seek or a rollback gives the same number as playing on. */
export function tweenValue(item: Moving, tick: number): number {
  const { from, to, start, ticks, ease, repeat } = item
  const play = clamp(Math.floor((tick - start) / ticks), 0, repeat?.times ?? 0)
  const share = (tick - start - play * ticks) / ticks
  return tween(from, to, repeat?.mirror && play % 2 === 1 ? 1 - share : share, ease)
}
