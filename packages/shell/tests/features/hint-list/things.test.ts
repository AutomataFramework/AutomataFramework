// What the buttons read from a game's list (step 10a): the things in reach by place, which is lit, and what a screen
// reader says for them.
import { expect, test } from 'bun:test'
import { spoken, thingsOf } from '../../../src/features/hint-list/things.ts'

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
  expect(spoken(thingsOf([]), word)).toBe('')
})

test("a screen reader hears the thing and its actions, then one word as the light moves along one thing's actions", () => {
  expect(spoken(thingsOf([hint('open', 5, true), hint('look', 5)]), word)).toBe('hintThing(t5|open, look)')
  expect(spoken(thingsOf([hint('open', 5), hint('look', 5, true)]), word)).toBe('look')
  // With two things in reach the thing is always named, so a player hears which one the buttons are for.
  expect(spoken(thingsOf([hint('open', 5), hint('read', 9, true), hint('turn', 9)]), word)).toBe(
    'hintThing(t9|read, turn)',
  )
})
