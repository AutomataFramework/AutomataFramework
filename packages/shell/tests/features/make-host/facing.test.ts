import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import { createSimulationHost, faceFrom, takeFacing } from '@automataframework/core'
import { makeHost } from '../../../src/api/make-host.ts'
import { createEvents } from '../../../src/events/bus.ts'
import { createShownFrame } from '../../../src/frames/shown.ts'
import { followHud } from '../../../src/host/hud.ts'
import { createParts } from '../../../src/parts/parts.ts'

test('the compass and minimap share the same host facing for one drawn tick', () => {
  using own = createSimulationHost()
  using other = createSimulationHost()
  let tick = 1
  const shown = createShownFrame({
    own,
    tick: () => tick,
    refreshHud() {},
    emit() {},
    captions() {},
    mute() {},
  })
  const navigator = { hud: atom(undefined), hudValues: atom<string[]>([]), view: atom({ kind: 'play' } as const) }
  const settings = atom({ hudMode: 0, motion: 0 })
  const round = atom(0)
  const host = makeHost({
    actions: [],
    layouts: [],
    hints: { own },
    settings: { store: settings },
    keeper: { arrived: atom(0) },
    capture: { status: atom(null) },
    session: { round },
    touch: {},
    navigator,
    parts: createParts(),
    events: createEvents(),
    film: { shown },
    drawnTick: shown.drawnTick,
    ui: { hudItems: new Map() },
  } as unknown as Parameters<typeof makeHost>[0])
  followHud(host, navigator)
  const facing = { position2D: { x: 3, y: 2 }, degrees: 30 }
  faceFrom(other, facing)
  expect(host.facing()).toBeUndefined()
  faceFrom(own, { ...facing, degrees: 90 })
  shown.refreshHud()
  expect(host.facing()).toEqual({ ...facing, degrees: 90 })
  expect(takeFacing(own)).toBeUndefined()
  faceFrom(own, facing)
  settings.set({ hudMode: 1, motion: 0 })
  expect(host.parts.facing.get()?.degrees).toBe(90)
  expect(host.facing()?.degrees).toBe(90)
  tick++
  shown.refreshHud()
  expect(host.facing()).toEqual(facing)
  tick++
  shown.refreshHud()
  expect(host.facing()).toBeUndefined()
  expect(takeFacing(other)).toEqual(facing)
  faceFrom(own, facing)
  tick++
  shown.refreshHud()
  round.set(1)
  expect(host.parts.facing.get()).toBeUndefined()
})
