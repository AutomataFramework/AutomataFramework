import { expect, test } from 'bun:test'
import {
  type Game,
  type Level,
  type State,
  levelSchema,
  moveFromCamera,
  newState,
  step,
  updateCamera,
} from '../../../src/index.ts'

const level: Level = levelSchema.parse({
  format: 1,
  id: 'level',
  kind: 'level3d',
  start: [0, 0, 0],
  objective: 'Go',
  areas: [
    { id: 'a', mode: 'shoulder', from: [-10, -10], to: [10, 10], yaw: 0 },
    { id: 'b', mode: 'orbit', from: [10, -10], to: [30, 10] },
    {
      id: 'c',
      mode: 'fixed',
      from: [30, -10],
      to: [50, 10],
      rail: [
        [30, 5, -10],
        [50, 5, -10],
      ],
    },
  ],
})
type G = { at: [number, number, number] }
const walker: Game<G> = {
  init: () => ({ at: [0, 0, 0] }),
  update(state) {
    updateCamera(state as State<unknown>, level, state.game.at)
    return state
  },
}
const push = (camera: [number, number]) => [{ down: [], sticks: { camera, zoom: [0, 0] as [number, number] } }]

test('up on the stick walks away from the camera, and right walks to its right, at any turn', () => {
  for (const yaw of [0, 0.7, Math.PI / 2, 2.5, -1.2]) {
    const [fx, fz] = [Math.cos(yaw), Math.sin(yaw)]
    const [ux, uz] = moveFromCamera([0, -1], yaw)
    expect(ux * fx + uz * fz).toBeCloseTo(1, 9)
    const [rx, rz] = moveFromCamera([1, 0], yaw)
    // Right of a camera facing (fx, fz) with y up is (-fz, fx).
    expect(rx * -fz + rz * fx).toBeCloseTo(1, 9)
  }
})

test('the camera stick turns shoulder and orbit cameras; crossing a border cuts to the new mode', () => {
  let state = newState(walker, { players: 1, seed: 1 })
  state = step(walker, state, push([1, 0]))
  expect(state.camera?.mode).toBe('shoulder')
  expect(state.camera?.yaw).toBeCloseTo(0.04, 9)
  state.game.at = [20, 0, 0]
  state = step(walker, state, push([0, 0]))
  expect(state.camera).toMatchObject({ mode: 'orbit', area: 'b' })
  expect(state.camera?.pitch).toBeCloseTo((50 * Math.PI) / 180, 9)
  // The orbit keeps the turn the player had.
  expect(state.camera?.yaw).toBeCloseTo(0.04, 9)
})

test('a fixed camera stands on its rail facing the player, and the stick does not turn it', () => {
  let state = newState(walker, { players: 1, seed: 1 })
  state.game.at = [40, 0, 0]
  state = step(walker, state, push([1, 0]))
  expect(state.camera?.mode).toBe('fixed')
  // The rail is at z = -10, straight behind the player: the camera faces +z.
  expect(state.camera?.yaw).toBeCloseTo(Math.PI / 2, 9)
  const [x, z] = moveFromCamera([0, -1], state.camera?.yaw ?? 0)
  expect([x, z].map((n) => Math.round(n * 1e9) / 1e9)).toEqual([0, 1])
})

test('a fixed area with no rail is a mistake in the file', () => {
  const broken = levelSchema.safeParse({ ...level, areas: [{ id: 'c', mode: 'fixed', from: [0, 0], to: [1, 1] }] })
  expect(broken.success).toBe(false)
})
