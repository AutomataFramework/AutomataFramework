import { expect, test } from 'bun:test'
import { playedWords } from '../../../src/features/saves-screen/played.ts'

// 60 ticks are a second; rounded down, so 59 s is still under a minute.
const second = 60
const minute = 60 * second
const hour = 60 * minute

test('under a minute of play is "Under 1 min played"', () => {
  expect(playedWords(0)).toEqual({ word: 'playedUnderMinute', inputs: {} })
  expect(playedWords(59 * second + 59)).toEqual({ word: 'playedUnderMinute', inputs: {} })
})

test('from a minute to just under an hour, the whole minutes', () => {
  expect(playedWords(60 * second)).toEqual({ word: 'playedMinutes', inputs: { minutes: 1 } })
  expect(playedWords(59 * minute + 59 * second)).toEqual({ word: 'playedMinutes', inputs: { minutes: 59 } })
})

test('from an hour, the hours and the minutes left over', () => {
  expect(playedWords(hour)).toEqual({ word: 'playedHours', inputs: { hours: 1, minutes: 0 } })
  expect(playedWords(hour + 5 * minute + 30 * second)).toEqual({
    word: 'playedHours',
    inputs: { hours: 1, minutes: 5 },
  })
  expect(playedWords(100 * hour)).toEqual({ word: 'playedHours', inputs: { hours: 100, minutes: 0 } })
})

test('a count that is not a whole number of 0 or more reads as no play', () => {
  expect(playedWords(-5)).toEqual({ word: 'playedUnderMinute', inputs: {} })
  expect(playedWords(Number.NaN)).toEqual({ word: 'playedUnderMinute', inputs: {} })
})
