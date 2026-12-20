import { expect, test } from 'bun:test'
import { createContext, provide, ticksFromSeconds } from '@automataframework/core'
import { drawPuff3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/features/draw/draw.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'

test('dust spreads and shrinks before disappearing', () => {
  provide(createContext(), () => {
    const { drawing } = drawing3D(referenceBackend3D())
    const at = { x: 2, y: 1, z: 0 }
    drawPuff3D(at, 0)
    const count = drawing.count
    expect(count).toBeGreaterThan(2)
    drawPuff3D(at, 12)
    const first = drawing.pool[0]!.placement
    const later = drawing.pool[count]!.placement
    expect(later.position3D.x).toBeGreaterThan(first.position3D.x)
    expect(later.scale3D!.x).toBeLessThan(first.scale3D!.x)
    drawPuff3D(at, ticksFromSeconds(0.4))
    expect(drawing.count).toBe(count * 2)
  })
})
