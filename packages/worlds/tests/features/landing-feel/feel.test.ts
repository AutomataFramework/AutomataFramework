import { expect, test } from 'bun:test'
import { takeFeedback, takeSounds, hashState, ticksFromSeconds } from '@automataframework/core'
import { drawPuff3D } from '@automataframework/3d'
import { setBodyVelocity3D } from '@automataframework/physics'
import { createLandingFeel3D, updateLandingFeel3D } from '../../../src/play.ts'
import { run } from '../../fixtures/play-room/run.ts'

test('PHY-42 eight metres gives ten steps and sprint shortens the interval', () => {
  run(({ capsule, advance }) => {
    advance(4)
    function walk(speed: number) {
      const feel = createLandingFeel3D()
      setBodyVelocity3D(capsule.id, { x: speed, y: 0, z: 0 })
      const times: number[] = []
      for (let tick = 1; tick <= 480 / speed; tick++) {
        updateLandingFeel3D(feel, capsule, tick, -60)
        for (const sound of takeSounds()) {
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
  run(({ capsule, feel }) => {
    function land(tick: number, drop: number, speed: number) {
      capsule.landed = { tick, drop, speed, ground: 'stone', position3D: { x: 0, y: 0, z: 0 } }
      updateLandingFeel3D(feel, capsule, tick, -60)
      const sound = takeSounds()[0]!
      expect(sound.id).toBe('land-stone')
      return 'track' in sound ? 0 : sound.options.volume!
    }
    const quiet = land(1, 1, 5)
    expect(takeFeedback()).toEqual([])
    expect(land(2, 3, 12)).toBeGreaterThan(quiet)
    expect(takeFeedback()).toEqual([{ type: 'rumble', strength: expect.closeTo(0.33, 2), milliseconds: 200 }])
    updateLandingFeel3D(feel, capsule, 3, 3)
    expect(feel.puffs).toHaveLength(3)
    updateLandingFeel3D(feel, capsule, 2 + ticksFromSeconds(0.4), 3)
    expect(feel.puffs).toHaveLength(1)
    updateLandingFeel3D(feel, capsule, 3 + ticksFromSeconds(0.4), 3)
    expect(feel.puffs).toHaveLength(0)
    for (let tick = 30; tick < 40; tick++) updateLandingFeel3D(feel, capsule, tick, tick)
    expect(feel.puffs).toHaveLength(8)
  })
})

function landingHash(hardLanding: number) {
  let hash = ''
  run(({ capsule, state, feel }) => {
    capsule.landed = { tick: 1, drop: 3, speed: 12, ground: 'stone', position3D: { x: 0, y: 0, z: 0 } }
    updateLandingFeel3D(feel, capsule, 1, -60, { hardLanding })
    hash = hashState(state)
    expect(takeFeedback().some((event) => event.type === 'rumble')).toBe(hardLanding === 9)
    expect(feel.puffs).toHaveLength(1)
    for (const puff of feel.puffs) drawPuff3D(puff.position3D, 12)
    expect(hashState(state)).toBe(hash)
  })
  return hash
}

test('PHY-50 rumble and puff drawing leave the same landing hash', () => {
  expect(landingHash(9)).toBe(landingHash(99))
})
