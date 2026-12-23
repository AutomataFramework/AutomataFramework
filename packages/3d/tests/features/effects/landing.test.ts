import { fixtureRenderer } from '../../lib/renderer.ts'
import { expect, test } from 'bun:test'
import { createContext, provide, dot3D, subtract3D, length3D } from '@automataframework/core'
import { drawLandingMark3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'

test('the landing ring follows the ground plane around the hit', () => {
  provide(createContext(), () => {
    const { drawing } = drawing3D(fixtureRenderer(), referenceBackend3D())
    const normal3D = { x: 0.6, y: 0.8, z: 0 },
      position3D = { x: 1, y: 2, z: 3 }
    drawLandingMark3D(fixtureRenderer(), { normal3D, position3D, ground: 'stone', body: 'floor', distance: 2 })
    expect(drawing.count).toBeGreaterThan(16)
    for (const { placement } of drawing.pool) {
      const offset = subtract3D(placement.position3D, position3D)
      expect(dot3D(offset, normal3D)).toBeCloseTo(0.01, 5)
      expect(length3D(offset)).toBeCloseTo(0.4, 3)
    }
  })
})
