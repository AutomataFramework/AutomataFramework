// Time, date and number words in the player's language (step 10a, criterion 13): the one place the shell asks `Intl`,
// a Facade over it. A formatter is made once per language and kind and kept, never once a frame.
import { ticksFromSeconds } from '@automataframework/core'

const made = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>()
/** The kept formatter for `key`, made the first time it is asked for. */
function kept<Format extends Intl.NumberFormat | Intl.DateTimeFormat>(key: string, make: () => Format): Format {
  const found = made.get(key) as Format | undefined
  if (found) return found
  const format = make()
  made.set(key, format)
  return format
}
/** How many formatters have been made so far (a test reads it). */
export const formattersMade = (): number => made.size

/** A number as the language writes it: 12,500 in English, 12.500 in Spanish. */
export const numberWords = (value: number, language: string): string =>
  kept(`number:${language}`, () => new Intl.NumberFormat(language)).format(value)

const dateKinds = {
  time: { timeStyle: 'short' },
  dateTime: { dateStyle: 'medium', timeStyle: 'short' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>
/** A moment (ms since 1970) as the language writes it: the time of day, or the date and the time. */
export const dateWords = (at: number, language: string, kind: keyof typeof dateKinds): string =>
  kept(`${kind}:${language}`, () => new Intl.DateTimeFormat(language, dateKinds[kind])).format(at)

/** A second, a minute and an hour of play, in ticks. */
const second = ticksFromSeconds(1)
const minute = ticksFromSeconds(60)
const hour = ticksFromSeconds(3600)

/** Ticks as whole hours, minutes past the hour and seconds past the minute, rounded down; none when not 0 or more. */
export function timeParts(ticks: number): { hours: number; minutes: number; seconds: number } {
  const played = Number.isFinite(ticks) && ticks > 0 ? ticks : 0
  return {
    hours: Math.floor(played / hour),
    minutes: Math.floor((played % hour) / minute),
    seconds: Math.floor((played % minute) / second),
  }
}

/** A part of a time in two figures: 05. */
const two = (part: number): string => String(part).padStart(2, '0')

/** Ticks as a clock reads them: `1:05`, and `1:02:03` from an hour. */
export function timeWords(ticks: number): string {
  const { hours, minutes, seconds } = timeParts(ticks)
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`
}
