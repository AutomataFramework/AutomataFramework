import { ticksFromSeconds } from '@automataframework/core'

/** The message that says how long a save has been played, and its numbers. */
export type PlayedWords =
  | { word: 'playedUnderMinute'; inputs: Record<string, never> }
  | { word: 'playedMinutes'; inputs: { minutes: number } }
  | { word: 'playedHours'; inputs: { hours: number; minutes: number } }

/** A minute and an hour of play, in ticks. */
const minute = ticksFromSeconds(60)
const hour = ticksFromSeconds(3600)

/**
 * How long a save has been played, in plain words: "Under 1 min played", "12 min played" or "1 h 5 min played",
 * rounded down. A count that is not a number of 0 or more reads as no play.
 */
export function playedWords(ticks: number): PlayedWords {
  const played = Number.isFinite(ticks) && ticks > 0 ? ticks : 0
  if (played < minute) return { word: 'playedUnderMinute', inputs: {} }
  if (played < hour) return { word: 'playedMinutes', inputs: { minutes: Math.floor(played / minute) } }
  return {
    word: 'playedHours',
    inputs: { hours: Math.floor(played / hour), minutes: Math.floor((played % hour) / minute) },
  }
}
