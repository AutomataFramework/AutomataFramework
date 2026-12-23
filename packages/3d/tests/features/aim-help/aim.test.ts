import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type WorldQuery3D,
  recordPlay,
  replayPlay,
  secondsFromTicks,
  createContext,
  provide,
  release,
} from '@automataframework/core'
import {
  type AimTarget3D,
  type ShoulderCamera3D,
  cameraCommand3D,
  createShoulderCamera3D,
  updateShoulderCamera3D,
  readLook3D,
  shoulderShot3D,
} from '../../../src/scene.ts'

const zero = { x: 0, y: 0, z: 0 }
const target = {
  body: 'player',
  position3D: zero,
  velocity3D: zero,
  facing3D: { ...zero, z: -1 },
  grounded: true,
  landed: 0,
}
const mark = (x = 0, z = -10, id = 'mark'): AimTarget3D => ({ id, position3D: { x: 0.44 + x, y: 1.55, z }, radius: 1 })
function rig(aimTargets: AimTarget3D[], strength = 1, query: WorldQuery3D | null = null) {
  const camera = { ...createShoulderCamera3D(), pitch: 0, aimStrength: strength }
  const look = { stick: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, mouse: { x: 0, y: 0 } }
  let tick = 0
  function run() {
    updateShoulderCamera3D(testSimulation(), camera, { target, look, recenter: false, aimTargets }, query, ++tick)
    return camera.yaw
  }
  return { camera, look, run }
}

test('CAM-33 mouse yaw and pitch match empty ground at every tick', () => {
  const full = rig([mark()]),
    empty = rig([])
  for (let tick = 0; tick < 120; tick++) {
    full.look.mouse = empty.look.mouse = { x: tick % 2 ? 0.1 : -0.1, y: 0.001 }
    expect(full.run()).toBe(empty.run())
    expect(full.camera.pitch).toBe(empty.camera.pitch)
  }
})

test('CAM-33 a simultaneous mouse turn is added after stick and drag assistance', () => {
  const mixed = rig([mark(1)])
  const assisted = rig([mark(1)])
  const mouse = rig([])
  mixed.look.stick.x = assisted.look.stick.x = 1
  mixed.look.drag.y = assisted.look.drag.y = 0.02
  mixed.look.mouse = mouse.look.mouse = { x: 0.2, y: -0.1 }
  expect(mixed.run()).toBeCloseTo(assisted.run() + mouse.run(), 10)
  expect(mixed.camera.pitch).toBeCloseTo(assisted.camera.pitch + mouse.camera.pitch, 10)
})

test('CAM-34 stronger aim help takes longer to cross a target', () => {
  for (const channel of ['stick', 'drag'] as const) {
    function cross(strength: number) {
      const { camera, look, run } = rig([mark()], strength)
      camera.yaw = -4
      look[channel].x = channel === 'stick' ? 1 : 0.04
      let count = 0
      while (camera.yaw < 4 && count < 100) {
        run()
        count++
      }
      expect(count).toBeLessThan(100)
      return count
    }
    expect(cross(1)).toBeGreaterThan(cross(0.5))
    expect(cross(0.5)).toBeGreaterThan(cross(0))
  }
})

test('CAM-35 lean is bounded, stops at the target and leaves idle aim alone', () => {
  const idle = rig([mark(1)])
  for (let tick = 0; tick < 600; tick++) expect(idle.run()).toBe(0)
  expect(idle.camera.pitch).toBe(0)
  const moving = rig([mark()])
  moving.look.stick.x = 1
  moving.camera.yaw = 1
  const yaw = moving.run()
  const turn = moving.camera.speed.x * secondsFromTicks(1) * 0.4
  expect(yaw).toBeLessThan(1 + turn)
  expect(yaw).toBeGreaterThanOrEqual(1 + turn - 30 * secondsFromTicks(1))
  const near = rig([mark()])
  near.look.drag.x = 0.001
  expect(near.run()).toBeCloseTo(0, 9)
})

function yawAfterDrag(targets: AimTarget3D[], query: WorldQuery3D | null = null) {
  const { look, run } = rig(targets, 1, query)
  look.drag.y = 0.001
  return run()
}

test('CAM-37 sight skips both bodies and the nearest visible angle wins before id', () => {
  const left = mark(-1, -10, 'a'),
    right = mark(1, -10, 'b')
  for (const pair of [
    [left, right],
    [right, left],
  ]) {
    expect(yawAfterDrag(pair)).toBeLessThan(0)
    expect(yawAfterDrag([...pair, mark(0.5, -10, 'z')])).toBeGreaterThan(0)
  }
  let rays = 0
  const query: WorldQuery3D = {
    ground: () => null,
    sweep: () => null,
    areasAt: () => [],
    sight(from, to, ask) {
      rays++
      expect(from).toEqual(shoulderShot3D(rig([]).camera).position3D)
      expect(ask?.skip).toEqual(['player', 'enemy'])
      return { body: 'wall', position3D: to, normal3D: zero, distance: 1, ground: 'stone' }
    },
  }
  expect(yawAfterDrag([{ ...left, body: 'enemy' }, mark(1, -40), mark(1, 10)], query)).toBe(0)
  expect(rays).toBe(1)
})

test('CAM-36 and CAM-38 recorded turns replay with help off and with a command on tick 40', () => {
  const own = createContext()
  try {
    provide(own, () => {
      const changes: number[] = []
      const game: Game<ShoulderCamera3D> = {
        init: () => ({ ...createShoulderCamera3D(), pitch: 0 }),
        command(state, command) {
          expect(cameraCommand3D(state.game, command)).toBe(true)
          changes.push(state.tick)
        },
        update(state, _inputs, simulation) {
          const input = { look: readLook3D(simulation), target, recenter: false }
          const before = structuredClone(state.game)
          updateShoulderCamera3D(simulation, state.game, { ...input, aimTargets: [mark()] }, null, state.tick)
          if (!state.game.aimStrength) {
            updateShoulderCamera3D(simulation, before, input, null, state.tick)
            expect(state.game).toEqual(before)
          }
          return state
        },
      }
      const recording = recordPlay(game, { players: 1, seed: 17 })
      for (let tick = 0; tick < 80; tick++) {
        const commands = tick === 40 ? [{ name: 'camera.aim-help', params: { strength: 0 } }] : []
        const state = recording.push([{ down: [], sticks: { look: [0.2, 0], 'look-drag': [0.001, 0] }, commands }])
        expect(state.game.aimStrength).toBe(tick < 40 ? 0.5 : 0)
      }
      const replay = replayPlay(game, recording.finish())
      expect(replay.same).toBe(true)
      expect(changes).toEqual([40, 40])
      expect(cameraCommand3D(replay.state.game, { name: 'other' })).toBe(false)
      expect(cameraCommand3D(replay.state.game, { name: 'camera.aim-help', params: { strength: 70 } })).toBe(true)
      expect(replay.state.game.aimStrength).toBe(0.7)
    })
  } finally {
    release(own)
  }
})
