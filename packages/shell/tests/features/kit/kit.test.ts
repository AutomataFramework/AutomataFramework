import { expect, test } from 'bun:test'
import { classes, sidesFrom2D } from '../../../src/features/kit/pure.ts'

test('E27 · the kit exposes theme classes and geometry without a page', () => {
  expect(classes.title).toContain('font-title')
  expect(sidesFrom2D()).toEqual({ left: 1, right: 1, top: 1, bottom: 1 })
})
