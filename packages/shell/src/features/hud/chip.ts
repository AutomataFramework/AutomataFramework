import type { Hud } from '../formats/formats.ts'

/**
 * What a HUD chip is read aloud as, in the language on: its own word, after the player's when it is one player's. An
 * `icon` chip shows only its value, so it is read as its word and that value, never as the icon's own name.
 */
export function chipName(
  item: Hud['items'][number],
  value: string,
  word: (name: string, inputs?: Record<string, unknown>) => string,
) {
  const name = item.type === 'icon' ? `${word(item.label)} ${value}` : word(item.label)
  return item.player === undefined ? name : `${word('player', { number: item.player + 1 })}: ${name}`
}
