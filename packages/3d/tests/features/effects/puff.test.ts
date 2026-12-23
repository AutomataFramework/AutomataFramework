import { fixtureRenderer } from '../../lib/renderer.ts'
import { expect, test } from 'bun:test'
import { createContext, hashState, newState, provide, ticksFromSeconds } from '@automataframework/core'
import { drawPuff3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'

test('PHY-50 dust spreads, shrinks and disappears without changing the game hash', () => {
  provide(createContext(), () => {
    const state = newState(
      { init: () => ({ position3D: { x: 2, y: 1, z: 0 } }), update: (current) => current },
      { seed: 17, players: 1 },
    )
    const before = hashState(state)
    const { drawing } = drawing3D(fixtureRenderer(), referenceBackend3D())
    const at = state.game.position3D
    drawPuff3D(fixtureRenderer(), at, 0)
    const count = drawing.count
    expect(count).toBeGreaterThan(2)
    drawPuff3D(fixtureRenderer(), at, 12)
    const first = drawing.pool[0]!.placement
    const later = drawing.pool[count]!.placement
    expect(later.position3D.x).toBeGreaterThan(first.position3D.x)
    expect(later.scale3D!.x).toBeLessThan(first.scale3D!.x)
    drawPuff3D(fixtureRenderer(), at, ticksFromSeconds(0.4))
    expect(drawing.count).toBe(count * 2)
    expect(hashState(state)).toBe(before)
  })
})
