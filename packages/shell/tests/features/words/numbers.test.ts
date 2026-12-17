// Step 10a, criterion 13: time, date and number words in the player's language, from one place, one formatter made
// per language and kind.
import { expect, test } from 'bun:test'
import { ticksFromSeconds } from '@automataframework/core'
import { dateWords, formattersMade, numberWords, timeParts, timeWords } from '../../../src/features/words/numbers.ts'

test('ticks read as time: minutes and seconds, and hours from an hour, rounded down to the second', () => {
  expect(timeWords(0)).toBe('0:00')
  expect(timeWords(ticksFromSeconds(65))).toBe('1:05')
  expect(timeWords(ticksFromSeconds(65) + 59)).toBe('1:05')
  expect(timeWords(ticksFromSeconds(59 * 60 + 59))).toBe('59:59')
  expect(timeWords(ticksFromSeconds(3599.6))).toBe('59:59')
  expect(timeWords(ticksFromSeconds(3600))).toBe('1:00:00')
  expect(timeWords(ticksFromSeconds(3723))).toBe('1:02:03')
  expect(timeWords(ticksFromSeconds(100 * 3600))).toBe('100:00:00')
})

test('a time that is not a number of 0 or more reads as 0:00', () => {
  for (const ticks of [-5, Number.NaN, Number.POSITIVE_INFINITY]) expect(timeWords(ticks)).toBe('0:00')
  expect(timeParts(-5)).toEqual({ hours: 0, minutes: 0, seconds: 0 })
})

test('the parts of a time: whole hours, minutes past the hour and seconds past the minute', () => {
  expect(timeParts(ticksFromSeconds(3723))).toEqual({ hours: 1, minutes: 2, seconds: 3 })
  expect(timeParts(ticksFromSeconds(59))).toEqual({ hours: 0, minutes: 0, seconds: 59 })
})

test('numbers are written the way the language writes them', () => {
  expect(numberWords(12500, 'en')).toBe('12,500')
  expect(numberWords(12500, 'es')).toBe('12.500')
  expect(numberWords(7, 'es')).toBe('7')
})

test('dates and times of day are written the way the language writes them', () => {
  const at = new Date(2026, 10, 27, 14, 5).getTime()
  expect(dateWords(at, 'en', 'time')).toMatch(/^2:05/)
  expect(dateWords(at, 'en', 'dateTime')).toContain('Nov 27, 2026')
  expect(dateWords(at, 'es', 'time')).toBe('14:05')
})

test('one formatter is made per language and kind, not one each time a value is written', () => {
  const before = formattersMade()
  for (let n = 0; n < 50; n++) numberWords(n * 1000, 'pt')
  for (let n = 0; n < 50; n++) dateWords(n, 'pt', 'time')
  expect(formattersMade() - before).toBe(2)
  numberWords(1, 'ko')
  expect(formattersMade() - before).toBe(3)
})
