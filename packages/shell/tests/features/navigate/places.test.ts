// Step 7, criterion 9: a screen remembers where you were, for Back only.
import { expect, test } from 'bun:test'
import { createPlaces } from '../../../src/features/screen-focus/places.ts'

test('Back to a screen gives back the part it was left on', () => {
  const places = createPlaces()
  places.leave('settings', 2)
  expect(places.arrive('settings', true)).toBe(2)
})

test('two levels deep, each screen keeps its own place', () => {
  const places = createPlaces()
  places.leave('settings', 3)
  places.leave('accessibility', 9)
  expect(places.arrive('accessibility', true)).toBe(9)
  expect(places.arrive('settings', true)).toBe(3)
})

test('a screen reached forward, not by Back, starts on its first part and forgets its place', () => {
  const places = createPlaces()
  places.leave('settings', 2)
  expect(places.arrive('settings', false)).toBe(0)
  expect(places.arrive('settings', true)).toBe(0)
})

test('a place is given back once', () => {
  const places = createPlaces()
  places.leave('settings', 2)
  places.arrive('settings', true)
  expect(places.arrive('settings', true)).toBe(0)
})

test('play starting forgets every place', () => {
  const places = createPlaces()
  places.leave('settings', 2)
  places.leave('accessibility', 4)
  places.forget()
  expect(places.arrive('settings', true)).toBe(0)
  expect(places.arrive('accessibility', true)).toBe(0)
})

test('a screen left with no part focused (a finger) keeps no place', () => {
  const places = createPlaces()
  places.leave('settings', 2)
  places.leave('settings', -1)
  expect(places.arrive('settings', true)).toBe(0)
})
