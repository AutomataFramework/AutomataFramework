import { test, expect } from 'bun:test'
import { createLoadBoundary, createRollbackSession, requestLoad, type Game } from '../../../src/index.ts'

test.each([false, true])(
  'a correction discards a predicted portal even if replay ends early (early outcome: %s)',
  async (early) => {
    const events: string[] = []
    const loads = createLoadBoundary(
      async (id) => {
        events.push('read ' + id)
        return { activate: () => events.push('show'), release: () => events.push('release') }
      },
      { hold: () => events.push('hold'), ready: () => events.push('ready') },
    )
    const game: Game<{}> = {
      init: () => ({}),
      update(state, inputs, simulation) {
        if (early && state.tick === 3 && !inputs[1]!.down.length) state.outcome = 'win'
        if (state.tick === 4 && inputs[1]!.down.length) requestLoad(simulation, 'yard')
        return state
      },
    }
    const session = createRollbackSession(game, { players: 2, seed: 1 }, { place: 0, loads })
    const idle = { down: [], sticks: {} }
    try {
      session.receive({ type: 'inputs', place: 1, from: 2, at: 0, list: [{ ...idle, down: ['go'] }] })
      for (let tick = 0; tick < 6; tick++) session.advance(() => idle)
      expect(events).toEqual(['read yard'])
      expect(session.confirmed).toBe(3)
      session.receive({ type: 'inputs', place: 1, from: 3, at: 1, list: [idle, idle, idle] })
      session.advance()
      await Promise.resolve()
      expect(events).toEqual(['read yard', 'release'])
      expect(session.confirmed).toBe(early ? 4 : 6)
    } finally {
      loads.reset()
      session.context.destroy()
    }
  },
)

test('a confirmed prediction rewinds to the portal and reuses inputs already sent', async () => {
  const sent: number[] = []
  const events: string[] = []
  const loads = createLoadBoundary(
    async (id) => {
      events.push(id)
      return { activate: () => events.push('show'), release: () => events.push('release ' + id) }
    },
    { hold: (tick) => events.push('hold ' + tick), ready: (tick) => events.push('ready ' + tick) },
  )
  const game: Game<{}> = {
    init: () => ({}),
    update(state, inputs, simulation) {
      if (state.tick === 3 && inputs[1]!.down.length) requestLoad(simulation, 'yard')
      if (state.tick === 5 && inputs[1]!.down.length) requestLoad(simulation, 'hall')
      return state
    },
  }
  const session = createRollbackSession(
    game,
    { players: 2, seed: 1 },
    { place: 0, loads, send: (input) => sent.push(input.from) },
  )
  const idle = { down: [], sticks: {} }
  const go = { ...idle, down: ['go'] }
  try {
    session.receive({ type: 'inputs', place: 1, from: 2, at: 0, list: [go] })
    for (let tick = 0; tick < 6; tick++) session.advance(() => idle)
    expect(events).toEqual(['yard', 'hall'])
    expect(session.state.tick).toBe(6)
    session.receive({ type: 'inputs', place: 1, from: 3, at: 1, list: [go, go, go] })
    session.advance(() => idle)
    await Promise.resolve()
    expect(session.state.tick).toBe(4)
    expect(session.waiting).toBe(true)
    expect(events).toEqual(['yard', 'hall', 'hold 4', 'show', 'ready 4', 'release hall'])
    loads.resume(4)
    session.catchUp(6, () => idle)
    expect(session.confirmed).toBe(6)
    expect(sent).toEqual([2, 3, 4, 5, 6, 7])
    expect(session.play().end.tick).toBe(6)
  } finally {
    loads.reset()
    session.context.destroy()
  }
})
