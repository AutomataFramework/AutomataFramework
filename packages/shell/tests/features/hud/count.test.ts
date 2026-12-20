// Step 10a, criterion 12: a count of pictures on the HUD. Its value comes as text ("2", or "2/3" with `of`); it shows
// that many filled pictures and the rest as outlines, or one picture and the number past 5 in all; it is read aloud as
// its word and "2 of 3".
import { expect, test } from 'bun:test'
import { countLook, countOf } from '../../../src/features/hud-count/count.ts'
import { chipName, chipText } from '../../../src/features/hud/chip.ts'
import { readsGame, valuesOf } from '../../../src/features/hud-values/read-path.ts'
import { createWords } from '../../../src/features/words/words.ts'
import * as shell from '../../../compiled/messages.js'

/** The shell's words, and the game's own word for its hearts. */
const words = (language: string) =>
  createWords({ shell, plain: { hearts: language === 'es' ? 'Corazones' : 'Hearts' } }, () => language).word
const hearts = { type: 'count', icon: 'heart', shows: 'game.hearts', label: 'hearts', where: 'top-left' } as const

test('the value reads as how many there are and, with `of`, how many in all', () => {
  expect(countOf('2/3')).toEqual({ have: 2, most: 3 })
  expect(countOf('4')).toEqual({ have: 4, most: undefined })
  expect(countOf('')).toEqual({ have: 0, most: undefined })
  expect(countOf('x/3')).toEqual({ have: 0, most: 3 })
  expect(countOf('2.7/3')).toEqual({ have: 2, most: 3 })
  // More than there are in all shows all of them filled, never more; fewer than none shows none.
  expect(countOf('5/3')).toEqual({ have: 3, most: 3 })
  expect(countOf('-1/3')).toEqual({ have: 0, most: 3 })
})

test('up to 5 in all: that many filled pictures and the rest as outlines', () => {
  expect(countLook({ have: 2, most: 3 })).toEqual({ filled: 2, empty: 1 })
  expect(countLook({ have: 0, most: 5 })).toEqual({ filled: 0, empty: 5 })
  expect(countLook({ have: 4, most: undefined })).toEqual({ filled: 4, empty: 0 })
})

test('more than 5 in all: one picture and the number', () => {
  expect(countLook({ have: 2, most: 6 })).toEqual({ picture: 'filled', number: 2 })
  expect(countLook({ have: 9, most: undefined })).toEqual({ picture: 'filled', number: 9 })
  expect(countLook({ have: 0, most: 8 })).toEqual({ picture: 'empty', number: 0 })
})

test('a count is read aloud as its word and "2 of 3", in English and in Spanish', () => {
  expect(chipName(hearts, '2/3', words('en'))).toBe('Hearts 2 of 3')
  expect(chipName(hearts, '2/3', words('es'))).toBe('Corazones 2 de 3')
  expect(chipName(hearts, '4', words('en'))).toBe('Hearts 4')
})

test("the HUD's values: a count with `of` reads both, from a number or from a path into the state", () => {
  const state = { game: { hearts: 2, most: 5, score: 12500 } }
  const items = [
    { ...hearts, of: 3 },
    { ...hearts, of: 'game.most' },
    hearts,
    { type: 'text', as: 'number', shows: 'game.score', label: 'stars', where: 'top' },
  ] as const
  expect(valuesOf(items, state)).toEqual(['2/3', '2/5', '2', '12500'])
})

test('a text item shows ticks as time and numbers in the language on; one without `as` shows its value as it is', () => {
  const time = { type: 'text', as: 'time', shows: 'game.ticksLeft', label: 'time', where: 'top' } as const
  const score = { ...time, as: 'number', shows: 'game.score' } as const
  expect(chipText(time, '3900', 'en')).toBe('1:05')
  expect(chipText(score, '12500', 'en')).toBe('12,500')
  expect(chipText(score, '12500', 'es')).toBe('12.500')
  expect(chipText({ ...score, as: undefined }, '12500', 'es')).toBe('12500')
  expect(chipText(score, '', 'en')).toBe('')
  expect(chipText(score, 'many', 'en')).toBe('many')
})

test("an item reads the game's store by what it shows or by a count's `of` path", () => {
  expect(readsGame({ ...hearts })).toBe(true)
  expect(readsGame({ ...hearts, shows: 'round.lives', of: 'game.most' })).toBe(true)
  expect(readsGame({ ...hearts, shows: 'round.lives', of: 3 })).toBe(false)
})
