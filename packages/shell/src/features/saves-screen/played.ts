/** Ticks in a second of play: the game steps 60 times a second. */
const perSecond = 60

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
  const minutesInAll = Number.isFinite(ticks) && ticks > 0 ? Math.floor(ticks / perSecond / 60) : 0
  if (minutesInAll < 1) return { word: 'playedUnderMinute', inputs: {} }
  if (minutesInAll < 60) return { word: 'playedMinutes', inputs: { minutes: minutesInAll } }
  return { word: 'playedHours', inputs: { hours: Math.floor(minutesInAll / 60), minutes: minutesInAll % 60 } }
}
