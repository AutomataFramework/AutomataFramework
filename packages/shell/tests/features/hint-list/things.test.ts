// What the buttons read from a game's list (step 10a): the things in reach by place, which is lit, and what a screen
// reader says for them.
import { expect, test } from 'bun:test'
import { named, spoken, thingsOf } from '../../../src/features/hint-list/things.ts'

const hint = (label: string, x: number, lit = false) => ({
  label,
  at: { x, y: 0 },
  thing: `t${x}`,
  lit,
})
const word = (key: string, values?: Record<string, string>) =>
  values ? `${key}(${Object.values(values).join('|')})` : key

test('hints with the same place are one thing, in the order asked; the lit one names its thing', () => {
  const list = [hint('open', 5), hint('look', 5), hint('read', 9, true), hint('turn', 9)]
  const { things, lit, litThing, litHere } = thingsOf(list)
  expect(things.map((one) => [one.name, one.first, one.hints.map((h) => h.label)])).toEqual([
    ['t5', 0, ['open', 'look']],
    ['t9', 2, ['read', 'turn']],
  ])
  expect([lit, litThing, litHere]).toEqual([2, 1, 0])
})

test('an empty list has no things and says nothing', () => {
  expect(thingsOf([]).things).toEqual([])
  expect(spoken(thingsOf([]), word, named(thingsOf([]), undefined))).toBe('')
})

test('a screen reader hears the thing and its actions when it shows, then one word as the light moves inside it', () => {
  const chest = (lit: number) => [
    hint('open', 5, lit === 0),
    hint('look', 5, lit === 1),
    hint('read', 9),
    hint('turn', 9),
  ]
  const first = named(thingsOf(chest(0)), undefined)
  expect(spoken(thingsOf(chest(0)), word, first)).toBe('hintThing(t5|open, look)')
  // Still the chest's first action on the next frame: the same words, so nothing is said again.
  const still = named(thingsOf(chest(0)), first)
  expect(spoken(thingsOf(chest(0)), word, still)).toBe('hintThing(t5|open, look)')
  // The light moves inside the chest, with a second thing in reach too: only the lit word.
  const moved = named(thingsOf(chest(1)), still)
  expect(spoken(thingsOf(chest(1)), word, moved)).toBe('look')
  // Back to the first action of the same thing: still one word, not the whole thing again.
  expect(spoken(thingsOf(chest(0)), word, named(thingsOf(chest(0)), moved))).toBe('open')
  // The light moves to the other thing: it is named with its actions.
  const sign = [hint('open', 5), hint('look', 5), hint('read', 9, true), hint('turn', 9)]
  expect(spoken(thingsOf(sign), word, named(thingsOf(sign), moved))).toBe('hintThing(t9|read, turn)')
})
