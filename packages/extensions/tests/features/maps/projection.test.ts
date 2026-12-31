import { expect, test } from 'bun:test'
import { projection } from '../../../src/ui-map/drawing/projection.ts'

test('keyboard pins use the map centre even before the drawing has a measured size', () => {
  const bounds2D = { x: -100, y: 30, width: 1100, height: 520 }
  for (const width of [0, 738, 1280]) {
    const map = projection(width, width / 2, bounds2D, 24, 1)
    expect(map.world()).toEqual({ x: 450, y: 290 })
    const zoomed = projection(width, width / 2, bounds2D, 24, 2, { x: 100, y: 240 })
    expect(zoomed.world().x).toBeCloseTo(100)
    expect(zoomed.world().y).toBeCloseTo(240)
  }
})
