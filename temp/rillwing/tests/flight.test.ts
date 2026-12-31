import { describe, expect, test } from 'bun:test'
import { hashState } from '@automataframework/core'
import { needed } from '../src/rules/down.ts'
import { type Sky, gatherer, press, takeOff } from './play.ts'

const wholeFlight = 60 * 120
const fly = async (steer: Parameters<Sky['fly']>[1], from?: number) => {
  const sky = await takeOff(from)
  sky.fly(wholeFlight, steer)
  return sky
}

describe('a whole flight', () => {
  test('a bird that follows the down gets home, and the same inputs give the same flight', async () => {
    const first = await fly(gatherer())
    const { carried, feathers, down } = first.game()
    expect({ outcome: first.state.outcome, carried, feathers }).toEqual({
      outcome: 'win',
      carried: down.length,
      feathers: 3,
    })
    const second = await fly(gatherer())
    expect(hashState(second.state)).toBe(hashState(first.state))
  })

  test('the canyon can be flown without a single roll', async () => {
    const calm = await fly(gatherer(false))
    expect(calm.state.outcome).toBe('win')
  })

  test('hitting rock three times ends it', async () => {
    const sky = await fly(() => press(1))
    expect({ outcome: sky.state.outcome, feathers: sky.game().feathers }).toEqual({ outcome: 'lose', feathers: 0 })
  })

  test('getting home with too little down is not enough', async () => {
    const sky = await fly(gatherer(), 1600)
    expect(sky.game().carried).toBeLessThan(needed)
    expect(sky.state.outcome).toBe('lose')
  })
})

describe('the wings', () => {
  test('diving gains speed and climbing spends it', async () => {
    const [dive, climb] = [await takeOff(700), await takeOff(700)]
    dive.fly(45, () => press(0, 1))
    climb.fly(45, () => press(0, -1))
    expect(dive.game().speed).toBeGreaterThan(climb.game().speed + 8)
    expect(dive.game().place3D.y).toBeLessThan(climb.game().place3D.y)
  })

  test('flying low over the water stores wind, and a roll spends it on speed', async () => {
    const sky = await takeOff(700)
    const { wind: before } = sky.game()
    sky.fly(200, ({ game }) => press(0, game.place3D.y > 2 ? 0.7 : 0))
    const { wind, speed } = sky.game()
    expect(wind).toBeGreaterThan(before + 0.2)
    sky.fly(1, () => press(0, 0, ['roll']))
    sky.fly(40, () => press(0))
    expect(sky.game().wind).toBeLessThan(wind - 0.2)
    expect(sky.game().speed).toBeGreaterThan(speed + 8)
  })

  test('a roll with no wind stored does nothing', async () => {
    const sky = await takeOff(700)
    sky.fly(1, () => press(0, 0, ['roll']))
    expect(sky.game().rolledAt).toBe(-1)
  })
})
