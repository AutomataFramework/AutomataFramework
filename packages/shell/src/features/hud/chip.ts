import type { Hud } from '../formats/formats.ts'
import { numberWords, timeWords } from '../words/numbers.ts'
import { countOf } from '../hud-count/count.ts'

/**
 * What a HUD chip is read aloud as, in the language on: its own word, after the player's when it is one player's. An
 * `icon` chip shows only its value, so it is read as its word and that value, never as the icon's own name; a `count`
 * as its word and "2 of 3" (or "2" with no `of`), as its pictures say.
 */
export function chipName(
  item: Hud['items'][number],
  value: string,
  word: (name: string, inputs?: Record<string, unknown>) => string,
) {
  const { have, most } = countOf(value)
  const counted = most === undefined ? String(have) : word('countOf', { count: have, most })
  const shown = item.type === 'icon' ? ` ${value}` : item.type === 'count' ? ` ${counted}` : ''
  const name = `${word(item.label)}${shown}`
  return item.player === undefined ? name : `${word('player', { number: item.player + 1 })}: ${name}`
}

/** What a `text` chip shows: its value, or with `as` that value as time (`1:05`) or as a number in the language on. */
export function chipText(item: Hud['items'][number], value: string, language: string): string {
  if (item.type !== 'text' || item.as === undefined || value === '' || !Number.isFinite(Number(value))) return value
  return item.as === 'time' ? timeWords(Number(value)) : numberWords(Number(value), language)
}
