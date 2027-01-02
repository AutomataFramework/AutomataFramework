import { afterEach, describe, expect, test } from 'bun:test'
import { hashState } from '@automataframework/core'
import { worldQuery3D } from '@automataframework/physics'
import { enter, goHome, thief, walker } from './play.ts'

afterEach(goHome)

/** Plays the careful thief, and holds every statue to the floor on the way. */
async function careful() {
  const table = await enter()
  const plays = thief()
  table.run(60 * 90, (simulation) => {
    for (const { feet3D } of simulation.game.listeners) {
      const floor = worldQuery3D(simulation).ground({ ...feet3D, y: 1 }, 2, { skip: ['player'] })
      expect(Math.abs(feet3D.y - floor!.position3D.y)).toBeLessThan(0.02)
    }
    return plays(simulation)
  })
  return table
}

describe('a whole run', () => {
  test('someone who runs everywhere is caught', async () => {
    const table = await enter()
    table.run(60 * 60, walker(1))
    expect(table.state.outcome).toBe('lose')
  })

  test('someone careful gets out unheard, and the same inputs give the same run', async () => {
    const first = await careful()
    const { carried, alarms } = first.simulation.game
    expect({ outcome: first.state.outcome, carried, alarms }).toEqual({
      outcome: 'win',
      carried: 5,
      alarms: 0,
    })
    const second = await careful()
    expect(hashState(second.state)).toBe(hashState(first.state))
  }, 60_000)
})
