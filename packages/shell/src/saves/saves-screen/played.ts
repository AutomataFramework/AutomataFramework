import { timeParts } from '../../words/numbers.ts'

/** The message that says how long a save has been played, and its numbers. */
export type PlayedWords =
  | { word: 'playedUnderMinute'; inputs: Record<string, never> }
  | { word: 'playedMinutes'; inputs: { minutes: number } }
  | { word: 'playedHours'; inputs: { hours: number; minutes: number } }

/**
 * How long a save has been played, in plain words: "Under 1 min played", "12 min played" or "1 h 5 min played",
 * rounded down. A count that is not a number of 0 or more reads as no play.
 */
export function playedWords(ticks: number): PlayedWords {
  const { hours, minutes } = timeParts(ticks)
  if (hours > 0) return { word: 'playedHours', inputs: { hours, minutes } }
  return minutes > 0 ? { word: 'playedMinutes', inputs: { minutes } } : { word: 'playedUnderMinute', inputs: {} }
}
