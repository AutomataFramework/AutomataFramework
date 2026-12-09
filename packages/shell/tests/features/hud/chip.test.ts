// Step 7, criterion 13, N5 (step 6's Gauntlet note, "a HUD chip's icon is read by its name"): an `icon` chip is read
// aloud as the item's own word in the language on and its value, never as the icon's own name.
import { expect, test } from 'bun:test'
import { chipName } from '../../../src/features/hud/chip.ts'
import { createWords } from '../../../src/features/words/words.ts'
import * as shell from '../../../compiled/messages.js'

const words = (language: string) => createWords({ shell }, () => language).word
const music = { type: 'icon', shows: 'game.room', label: 'music', where: 'top' } as const

test('an icon chip is read as its word in the language on and its value, in English and in Spanish', () => {
  expect(chipName(music, '3', words('en'))).toBe('Music 3')
  expect(chipName(music, '3', words('es'))).toBe('Música 3')
  expect(chipName({ ...music, player: 1 }, '3', words('es'))).toBe('Jugador 2: Música 3')
})

test('a text chip and a bar are read by their word alone, as their value is read from what shows', () => {
  expect(chipName({ ...music, type: 'text' }, '3', words('en'))).toBe('Music')
  expect(chipName({ ...music, type: 'bar' }, '0.5', words('en'))).toBe('Music')
})
