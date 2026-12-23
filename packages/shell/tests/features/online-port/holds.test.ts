import { expect, test } from 'bun:test'
import { type Game, createRollbackSession, release, isDown, simulationOf } from '@automataframework/core'
import { clientMessage as relay } from '@automataframework/rooms/protocol'
import { clientMessage, serverMessage } from '../../../src/online/protocol.ts'

test('A second player’s held button survives a recovery frame through both wire schemas', () => {
  const game: Game<{ moves: number }> = {
    init: () => ({ moves: 0 }),
    holds: (state, player) => state.tick === 2 && player === 1,
    update(state, _inputs, simulation) {
      if (isDown(simulation, 'use', 1)) state.game.moves++
      return state
    },
  }
  const start = { players: 2, seed: 1 }
  const session = createRollbackSession(game, start, { place: 0 })
  const back = createRollbackSession(game, start, { place: 1 })
  const idle = { down: [], sticks: {} }
  const use = { down: ['use'], sticks: {} }
  try {
    session.receive({ type: 'inputs', place: 1, from: 2, list: [use], at: 0 })
    for (let tick = 0; tick < 3; tick++) session.advance(() => idle)
    const message = clientMessage.parse({ type: 'memento', memento: session.capture() })
    const sent = relay.parse(JSON.parse(JSON.stringify(message)))
    if (sent.type !== 'memento') throw new Error('Expected a recovery frame')
    expect(sent.memento.masked).toEqual([[], ['use']])
    const reply = serverMessage.parse({ type: 'resync', memento: sent.memento, inputs: [] })
    if (reply.type !== 'resync') throw new Error('Expected a resync')
    back.restore(reply.memento as ReturnType<typeof session.capture>, reply.inputs)
    expect(isDown(simulationOf(back.context)!, 'use', 1)).toBe(false)
    expect(back.context.masked).toEqual([[], ['use']])
  } finally {
    release(session.context)
    release(back.context)
  }
})
