import { expect, test } from 'bun:test'
import { slotPlace, slotTranslation } from '../../../src/features/clear-row/row.ts'

const phone = { left: 0, top: 0, right: 360, bottom: 463 }
const pause = { left: 296, top: 15, right: 344, bottom: 63 }
const time = { left: 110, top: 73, right: 250, bottom: 122 }

test('Time stays centred until it meets Dash, then slides under Pause on the Bigger text row', () => {
  expect(slotPlace(time, phone, [pause])).toEqual(time)
  const dash = { left: 15, top: 73, right: 181.25, bottom: 122 }
  expect(slotPlace(time, phone, [dash, pause])).toEqual({ ...time, left: 189.25, right: 329.25 })
})

test('a right chip moves Time left, or down if the two corners leave no room', () => {
  const right = { left: 212, top: 73, right: 310, bottom: 122 }
  const left = { ...right, left: 12, right: 105 }
  expect(slotPlace(time, phone, [right])?.right).toBe(204)
  expect(slotPlace(time, phone, [left, right])).toEqual({ ...time, top: 130, bottom: 179 })
})

test('slot translations keep eight pixels clear on both sides, even in an exact fit', () => {
  const left = { ...time, left: 0, right: 110.25 }
  const right = { ...time, left: 266.25, right: 360 }
  expect(slotTranslation(time, phone, [left])).toBe('9px 0px')
  expect(slotTranslation(time, phone, [left, right])).toBe('8.25px 0px')
  expect(slotTranslation(time, phone, [{ ...right, left: 257.75 }])).toBe('-1px 0px')
})
