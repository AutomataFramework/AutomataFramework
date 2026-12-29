import { expect, test } from 'bun:test'
import { takeFeedback, takeSounds, hashState, ticksFromSeconds, ticksPerSecond } from '@automataframework/core'
import { setBodyVelocity3D } from '@automataframework/physics'
import { createLandingFeel, landingFeelEntries, updateLandingFeel } from '../../../src/play.ts'
import { run } from '../../fixtures/play-room/run.ts'

test('PHY-42 eight metres at a fixed stride gives ten steps and sprint shortens the interval', () => {
  run(({ simulation, capsule, advance }) => {
    advance(4)
    function walk(speed: number) {
      const feel = createLandingFeel()
      capsule.stepPhase = 0
      setBodyVelocity3D(simulation, capsule.id, { x: speed, y: 0, z: 0 })
      const times: number[] = []
      for (let tick = 1; tick <= (8 * ticksPerSecond) / speed; tick++) {
        updateLandingFeel(simulation, feel, capsule, tick, -1, { stride: 0.8 })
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
  run(({ simulation, capsule, feel, advance }) => {
    function land(tick: number, drop: number, speed: number) {
      capsule.landed = { tick, drop, speed, ground: 'stone', position3D: { x: 0, y: 0, z: 0 } }
      updateLandingFeel(simulation, feel, capsule, tick, -1)
      advance(1)
      const sound = takeSounds(simulation)[0]!
      expect(sound.id).toBe('land-stone')
      return 'track' in sound ? 0 : sound.options.volume!
    }
    const quiet = land(1, 1, 5)
    expect(takeFeedback(simulation)).toEqual([])
    expect(land(2, 3, 12)).toBeGreaterThan(quiet)
    expect(takeFeedback(simulation)).toContainEqual({
      type: 'rumble',
      strength: expect.closeTo(1 / 3),
      milliseconds: 200,
    })
    updateLandingFeel(simulation, feel, capsule, 3, 3)
    expect(feel.puffs).toHaveLength(3)
    updateLandingFeel(simulation, feel, capsule, 2 + ticksFromSeconds(0.4), 3)
    expect(feel.puffs).toHaveLength(1)
    updateLandingFeel(simulation, feel, capsule, 3 + ticksFromSeconds(0.4), 3)
    expect(feel.puffs).toHaveLength(0)
    for (let tick = 30; tick < 40; tick++) updateLandingFeel(simulation, feel, capsule, tick, tick)
    expect(feel.puffs).toHaveLength(8)
  })
})

function landingHash(hardLanding: number) {
  let hash = ''
  run(({ simulation, capsule, state, feel, advance }) => {
    capsule.landed = { tick: 1, drop: 3, speed: 12, ground: 'stone', position3D: { x: 0, y: 0, z: 0 } }
    updateLandingFeel(simulation, feel, capsule, 1, -1, { hardLanding })
    advance(1)
    hash = hashState(state)
    expect(takeFeedback(simulation).some((event) => event.type === 'rumble')).toBe(hardLanding === 9)
    expect(feel.puffs).toHaveLength(1)
  })
  return hash
}

test('PHY-50 landing hashes match with and without rumble', () => {
  expect(landingHash(9)).toBe(landingHash(99))
})

test('stock landings scale trauma and downward kick from the hard threshold to twice its speed', () => {
  expect(landingFeelEntries[0]?.event).toBe('land')
  for (const speed of [8, 9, 18]) {
    run(({ simulation, capsule, feel, advance }) => {
      const position3D = { x: 3, y: 2, z: 1 }
      capsule.landed = { tick: 1, drop: 3, speed, ground: 'wood', position3D }
      updateLandingFeel(simulation, feel, capsule, 1, -1)
      advance(1)
      expect(takeSounds(simulation)[0]).toMatchObject({ id: 'land-wood', options: { position3D } })
      expect(takeFeedback(simulation)).toEqual(
        speed < 9
          ? []
          : [
              { type: 'shake', strength: speed === 9 ? 0.2 : 0.4 },
              { type: 'kick', strength: speed === 9 ? 0.175 : 0.35, direction: [0, -1, 0] },
              { type: 'rumble', strength: speed === 9 ? 0.2 : 1, milliseconds: 200 },
            ],
      )
    })
  }
})

test('authored land and step rows receive positions alongside the surface sounds', () => {
  run(
    ({ simulation, capsule, feel, advance }) => {
      advance(4)
      const position3D = { x: 3, y: 2, z: 1 }
      capsule.landed = { tick: 5, drop: 4, speed: 18, ground: 'wood', position3D }
      capsule.stepPhase = 0.99
      setBodyVelocity3D(simulation, capsule.id, { x: 2, y: 0, z: 0 })
      updateLandingFeel(simulation, feel, capsule, 5, -1)
      expect(capsule.stepPhase).toBeCloseTo(0.99 + 2 / ticksPerSecond / 0.7, 8)
      advance(1)
      const sounds = takeSounds(simulation)
      expect(sounds.map((sound) => sound.id)).toEqual(['land-wood', 'step-stone', 'thump', 'tap'])
      expect(sounds[2]).toMatchObject({ options: { position3D } })
      expect(sounds[3]).toMatchObject({ options: { position3D: expect.anything() } })
      expect(takeFeedback(simulation)).toEqual([])
    },
    [
      { id: 'land', event: 'land', sound: { id: 'thump' } },
      { id: 'step', event: 'step', sound: { id: 'tap' } },
    ],
  )
})
