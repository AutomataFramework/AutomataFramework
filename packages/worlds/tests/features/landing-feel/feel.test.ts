import { expect, test } from 'bun:test'
import { takeFeedback, takeSounds, hashState, ticksFromSeconds } from '@automataframework/core'
import { setBodyVelocity3D } from '@automataframework/physics'
import { createLandingFeel3D, updateLandingFeel3D } from '../../../src/play.ts'
import { run } from '../../fixtures/play-room/run.ts'

test('PHY-42 eight metres gives ten steps and sprint shortens the interval', () => {
  run(({ simulation, capsule, advance }) => {
    advance(4)
    function walk(speed: number) {
      const feel = createLandingFeel3D()
      setBodyVelocity3D(simulation, capsule.id, { x: speed, y: 0, z: 0 })
      const times: number[] = []
      for (let tick = 1; tick <= 480 / speed; tick++) {
        updateLandingFeel3D(simulation, feel, capsule, tick, -60)
        for (const sound of takeSounds(simulation)) {
          expect(sound.id).toBe('step-stone')
          times.push(tick)
        }
      }
      expect(times).toHaveLength(10)
      return times[1]! - times[0]!
    }
    expect(walk(5)).toBeGreaterThan(walk(7.5))
  })
})
test('PHY-42 and PHY-50 landings scale sound and rumble while dust expires', () => {
  run(({ simulation, capsule, feel }) => {
    function land(tick: number, drop: number, speed: number) {
      capsule.landed = { tick, drop, speed, ground: 'stone', position3D: { x: 0, y: 0, z: 0 } }
      updateLandingFeel3D(simulation, feel, capsule, tick, -60)
      const sound = takeSounds(simulation)[0]!
      expect(sound.id).toBe('land-stone')
      return 'track' in sound ? 0 : sound.options.volume!
    }
    const quiet = land(1, 1, 5)
    expect(takeFeedback(simulation)).toEqual([])
    expect(land(2, 3, 12)).toBeGreaterThan(quiet)
    expect(takeFeedback(simulation)).toEqual([{ type: 'rumble', strength: expect.closeTo(0.33, 2), milliseconds: 200 }])
    updateLandingFeel3D(simulation, feel, capsule, 3, 3)
    expect(feel.puffs).toHaveLength(3)
    updateLandingFeel3D(simulation, feel, capsule, 2 + ticksFromSeconds(0.4), 3)
    expect(feel.puffs).toHaveLength(1)
    updateLandingFeel3D(simulation, feel, capsule, 3 + ticksFromSeconds(0.4), 3)
    expect(feel.puffs).toHaveLength(0)
    for (let tick = 30; tick < 40; tick++) updateLandingFeel3D(simulation, feel, capsule, tick, tick)
    expect(feel.puffs).toHaveLength(8)
  })
})

function landingHash(hardLanding: number) {
  let hash = ''
  run(({ simulation, capsule, state, feel }) => {
    capsule.landed = { tick: 1, drop: 3, speed: 12, ground: 'stone', position3D: { x: 0, y: 0, z: 0 } }
    updateLandingFeel3D(simulation, feel, capsule, 1, -60, { hardLanding })
    hash = hashState(state)
    expect(takeFeedback(simulation).some((event) => event.type === 'rumble')).toBe(hardLanding === 9)
    expect(feel.puffs).toHaveLength(1)
  })
  return hash
}

test('PHY-50 landing hashes match with and without rumble', () => {
  expect(landingHash(9)).toBe(landingHash(99))
})
