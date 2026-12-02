// Criteria 5 and 6 in Node: up on the stick walks away from the camera in every mode, each border is a cut, and a
// recorded walk through all three areas replays to the same hash, with the camera's turn in the state.
import { beforeAll, expect, test } from 'bun:test'
import { type Inputs, type Level, type State, content, recordPlay, replayPlay } from '@automataframework/core'
import { createRig } from '../../../src/features/camera/rig.ts'
import { type Blockout, rules } from '../../fixtures/blockout/src/play.ts'
import { input, loadBlockout } from '../../lib/blockout.ts'

beforeAll(loadBlockout)

type Point = [number, number, number]
const straight = (p: Point) => p

/** Where the area's camera is for the player at `feet`, from a rig set up for the blockout. */
function cameraAt(rig: ReturnType<typeof createRig>, state: State<Blockout>, feet: Point): Point {
  const top: Point = [feet[0], feet[1] + 1.5, feet[2]]
  if (!state.camera) throw new Error('The game has no camera yet.')
  return [...rig.frame(state.camera, { pivot: top, look: top, feet }, null, 1 / 60).position] as Point
}

// A turn right and then the same turn back, so the walk still heads for the gate.
const turn = (n: number): [number, number] => [n % 60 < 10 ? 0.5 : n % 60 >= 30 && n % 60 < 40 ? -0.5 : 0, 0]

/** The walk: up, with the camera turned now and then, skipping the gate's cutscene, then up and right. */
function walk(): Inputs[] {
  const all: Inputs[] = []
  for (let n = 0; n < 300; n += 1) all.push(input({ move: [0, -1], camera: turn(n) }))
  all.push(input({}, ['skip']))
  for (let n = 0; n < 60; n += 1) all.push(input({ move: [0, -1] }))
  for (let n = 0; n < 60; n += 1) all.push(input({ move: [1, 0] }))
  return all
}

test('up on the stick walks away from the camera in every mode, and the walk passes through all three', () => {
  const rig = createRig(content<Level>('level').areas, { shoulder: straight, orbit: straight })
  rig.setSize(960, 540)
  const play = recordPlay(rules, { players: 1, seed: 7 })
  const modes = new Set<string>()
  let checked = 0
  let from = [...content<Level>('level').start] as Point
  for (const inputs of walk()) {
    const state = play.push(inputs)
    const to = state.game.player
    const move = inputs[0]?.sticks.move ?? [0, 0]
    const last = from
    from = [...to]
    if (!state.camera || state.cutscene || move[0] !== 0 || move[1] === 0) continue
    modes.add(state.camera.mode)
    const at = cameraAt(rig, state, last)
    const [stepX, stepZ] = [to[0] - last[0], to[2] - last[2]]
    const [awayX, awayZ] = [last[0] - at[0], last[2] - at[2]]
    if (Math.hypot(stepX, stepZ) === 0) continue
    expect({ mode: state.camera.mode, away: stepX * awayX + stepZ * awayZ > 0 }).toEqual({
      mode: state.camera.mode,
      away: true,
    })
    checked += 1
  }
  expect([...modes].toSorted()).toEqual(['fixed', 'orbit', 'shoulder'])
  expect(checked).toBeGreaterThan(200)
})

/** The walk, recorded, with one last turn of the camera by `last`. */
function record(last: number) {
  const play = recordPlay(rules, { players: 1, seed: 7 })
  for (const inputs of walk()) play.push(inputs)
  play.push(input({ camera: [last, 0] }))
  return play.finish()
}

test('a recorded walk replays in Node to the same hash, and the camera turn is part of it', () => {
  const play = record(0)
  expect(replayPlay(rules, play).same).toBe(true)
  expect(record(1).end.hash).not.toBe(play.end.hash)
})

test('crossing into another area is a cut: the first frame there is where that camera sits, not on the way', () => {
  const level = content<Level>('level')
  const fresh = () => {
    const rig = createRig(level.areas, { shoulder: straight, orbit: straight })
    rig.setSize(960, 540)
    return rig
  }
  const feet: Point = [10.5, 0, 0]
  const top: Point = [10.5, 1.5, 0]
  const shoulder = { mode: 'shoulder' as const, yaw: 0, pitch: 0.3, zoom: 1, area: 'start' }
  const orbit = { mode: 'orbit' as const, yaw: 0, pitch: 0.87, zoom: 1, area: 'yard' }
  const moving = fresh()
  for (let n = 0; n < 30; n += 1) moving.frame(shoulder, { pivot: top, look: top, feet }, null, 1 / 60)
  const cut = [...moving.frame(orbit, { pivot: top, look: top, feet }, null, 1 / 60).position]
  const there = [...fresh().frame(orbit, { pivot: top, look: top, feet }, null, 1 / 60).position]
  cut.forEach((value, index) => expect(value).toBeCloseTo(there[index] ?? Number.NaN, 5))
})

test('in the semi-fixed area the camera runs on its rail and looks at the player', () => {
  const level = content<Level>('level')
  const rig = createRig(level.areas, { shoulder: straight, orbit: straight })
  rig.setSize(960, 540)
  const gate = { mode: 'fixed' as const, yaw: Math.PI / 2, pitch: 0.3, zoom: 1, area: 'gate' }
  for (const x of [34, 40, 48]) {
    const feet: Point = [x, 0, 2]
    const shot = rig.frame(gate, { pivot: [x, 1.5, 2], look: [x, 1.5, 2], feet }, null, 1 / 60)
    expect(shot.position[0]).toBeCloseTo(x, 1)
    expect(shot.position[1]).toBeCloseTo(6, 3)
    expect(shot.position[2]).toBeCloseTo(-11, 3)
    expect([...shot.lookAtTarget]).toEqual([x, 1.5, 2])
  }
})
