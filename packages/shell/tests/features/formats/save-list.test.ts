import { expect, test } from 'bun:test'
import { screenSchema } from '../../../src/formats/screen-schemas.ts'

const screen = (list: Record<string, unknown>) => ({
  format: 2,
  id: 'save',
  kind: 'screen',
  title: 'saveYourGame',
  items: [{ id: 'saves', type: 'list', from: 'saves', ...list }],
})

test('a saves list with "does": "save" is "Save your game"; without it, the list a save is loaded from', () => {
  expect(screenSchema.safeParse(screen({ does: 'save' })).success).toBe(true)
  expect(screenSchema.safeParse(screen({})).success).toBe(true)
  // Only `save` is a thing a saves list may do: anything else is named, not quietly read as a load.
  expect(screenSchema.safeParse(screen({ does: 'delete' })).success).toBe(false)
})

test('"does": "save" is only for a saves list', () => {
  expect(screenSchema.safeParse(screen({ from: 'languages', does: 'save' })).success).toBe(false)
})
