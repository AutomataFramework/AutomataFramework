import { expect, test } from 'bun:test'
import { hashState, newState, restoreState, serialize, step, type Game } from '@automataframework/core'
import { orbitShot, type OrbitCamera } from '@automataframework/3d/scene'
import { bodyVelocity3D } from '@automataframework/physics'
import { openProject } from '../../../../tests/lib/example-project.ts'

test('the capsule steers at half speed after an orbit turn and replays through a save', async () => {
  await using project = await openProject('examples-3d/capsule')
  async function run(restore: boolean) {
    using running = await project.start()
    const { host } = running
    const game = running.game as Game<{ camera: OrbitCamera; status: string }>
    let state = newState(game, { players: 1, seed: 13 }, host)
    const hashes: string[] = []
    function advance(ticks: number, move: [number, number], drag = 0) {
      for (let tick = 0; tick < ticks; tick++) {
        state = step(game, state, [{ down: [], sticks: { move, 'look-drag': [drag, 0] } }])
        hashes.push(hashState(state))
      }
      return bodyVelocity3D(host, 'player')
    }

    const full = advance(40, [0, -1])
    expect(full.x).toBeCloseTo(0)
    expect(full.z).toBeCloseTo(-1.45)
    advance(3, [0, 0], 0.75)
    expect(state.game.camera.mode).toBe('orbit')
    expect(state.game.camera.yaw).toBeGreaterThan(0)
    if (restore) {
      const restored = restoreState(structuredClone(serialize(state)), host)
      if (!restored.ok) throw Error(restored.missing)
      state = restored.state
    }
    advance(45, [0, 0])
    expect(state.game.camera.yaw).toBeCloseTo(90)
    const shot = orbitShot(state.game.camera)
    expect(shot.target3D.x).toBeGreaterThan(shot.position3D.x)
    expect(shot.target3D.z).toBeCloseTo(shot.position3D.z)

    const half = advance(40, [0, -0.5])
    expect(state.game.status).toBe('statusWalk')
    expect(half.x).toBeCloseTo(-full.z / 2)
    expect(half.z).toBeCloseTo(0)
    const right = advance(40, [1, 0])
    expect(right.x).toBeCloseTo(0)
    expect(right.z).toBeCloseTo(1.45)
    return hashes
  }
  expect(await run(true)).toEqual(await run(false))
}, 60000)
