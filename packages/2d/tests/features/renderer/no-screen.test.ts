// Step 10c criterion 5: a game's rules do not see the screen. Read with no renderer (a headless check of a replay),
// the view and the size throw the renderer's own error, so an update that reads them fails loudly.
import { expect, test } from 'bun:test'
import { screenSize, uncoveredView2D, view2D } from '../../../src/renderer/renderer.ts'

test('view2D, uncoveredView2D and screenSize throw "Drawing has not started" with no renderer', () => {
  expect(() => uncoveredView2D(undefined as never)).toThrow('Drawing has not started')
  expect(() => view2D(undefined as never)).toThrow('Drawing has not started')
  expect(() => screenSize(undefined as never)).toThrow('Drawing has not started')
})
