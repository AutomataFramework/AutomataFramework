import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import { createSimulationHost, faceFrom, takeFacing } from '@automataframework/core'
import { makeHost } from '../../../src/api/make-host.ts'

test('the HUD consumes facing from the same host as its game hints', () => {
  using own = createSimulationHost()
  using other = createSimulationHost()
  const host = makeHost({
    actions: [],
    layouts: [],
    hints: { own },
    settings: { store: atom({}) },
    keeper: { arrived: atom(0) },
    capture: { status: atom(null) },
    session: {},
    touch: {},
    navigator: {},
  } as unknown as Parameters<typeof makeHost>[0])
  const facing = { position2D: { x: 3, y: 2 }, degrees: 30 }
  faceFrom(other, facing)
  expect(host.facing()).toBeUndefined()
  faceFrom(own, { ...facing, degrees: 90 })
  expect(host.facing()).toEqual({ ...facing, degrees: 90 })
  expect(host.facing()).toBeUndefined()
  expect(takeFacing(other)).toEqual(facing)
})
