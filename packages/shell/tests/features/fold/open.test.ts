import { expect, test } from 'bun:test'
import { foldOf } from '../../../src/features/fold/open.ts'

test("a drop-down's heading reads as open or closed from its mark; anything else is not a heading", () => {
  expect(foldOf('open')).toBe('open')
  expect(foldOf('closed')).toBe('closed')
  expect(foldOf(null)).toBeUndefined()
  expect(foldOf('')).toBeUndefined()
  expect(foldOf('Open')).toBeUndefined()
})
