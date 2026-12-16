// Step 10c criterion 5: a game's rules do not see the screen. Read with no renderer (a headless check of a replay),
// the view and the size throw the renderer's own error, so an update that reads them fails loudly.
import { expect, test } from 'bun:test'
import { screenSize, view2D } from '../../../src/features/renderer/renderer.ts'

test('view2D and screenSize throw "Drawing has not started" with no renderer', () => {
  expect(() => view2D()).toThrow('Drawing has not started')
  expect(() => screenSize()).toThrow('Drawing has not started')
})
