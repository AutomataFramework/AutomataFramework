import { expect, test } from 'bun:test'
import { centerOf } from '../../../src/features/sound-marks/center.ts'

test('hidden listeners keep their game position for cues but center the ring in the page box', () => {
  const bounds = { x: 30, y: 40, width: 500, height: 300 } as DOMRect
  const player = { x: 12, y: 18 }
  const view = () => ({ scale: 2, canvas: { left: bounds.x, top: bounds.y }, view: { left: 0, top: 0 } })
  const project = (visible: boolean) => centerOf(bounds, player, { view, toPage: () => ({ x: 54, y: 76, visible }) })
  expect(project(false)).toEqual({ point: player, x: 280, y: 190 })
  expect(project(true)).toEqual({ point: player, x: 54, y: 76 })
})
