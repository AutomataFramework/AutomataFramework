import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  createRuleManager,
  createRuleMemory,
  secondOrderAngleState,
  stepSecondOrderAngle,
  secondsFromTicks,
} from '@automataframework/core'
import { type PathsFile, createBlockers, createWalk, setBlocker } from '@automataframework/extensions/paths'
import { type SequenceFile, createSequencer, createSequences } from '@automataframework/extensions/sequences'
import { createPathMap3D, createWalker, settleWalker, walkerFor } from '../../../src/index.ts'

const paths: PathsFile = {
  format: 1,
  kind: 'paths',
  id: 'hill',
  blockers: [{ id: 'gate', closed: false }],
  graph: {
    places: [
      { id: 'foot', position2D: { x: 0, y: 0 } },
      { id: 'bend', position2D: { x: 15, y: 0 } },
      { id: 'top', position2D: { x: 15, y: 8 } },
      { id: 'roof', position2D: { x: 15, y: 12 } },
    ],
    edges: [
      { from: 'foot', to: 'bend', cost: 1, blocker: 'gate' },
      { from: 'bend', to: 'top', cost: 1 },
      { from: 'top', to: 'roof', cost: 1 },
    ],
  },
}
const map = createPathMap3D(paths, [
  { x: 0, y: 0, z: 0 },
  { x: 6, y: 4.5, z: -0 },
  { x: 6, y: 4.5, z: 8 },
  { x: 6, y: 8.5, z: 8 },
])
const move = { type: 'move', who: 'guide', to: 'bend' } as const
type Steps = SequenceFile['steps']

function scene(steps: Steps, speed = 1.875) {
  const guide = createWalker(map, 'foot')
  const guest = createWalker(map, 'top')
  const blockers = createBlockers(paths)
  const file: SequenceFile = { format: 1, kind: 'sequence', id: 'climb', paths: paths.id, skippable: true, steps }
  const runner = createSequencer(createRuleManager(), [file], {
    walker: (who) => walkerFor(who === 'guide' ? guide : guest, map, blockers, speed),
  })
  const sequences = createSequences()
  const memory = createRuleMemory()
  const clock = { tick: 0 }
  runner.start(clock, sequences, file.id)
  function advance(skip = false) {
    clock.tick++
    if (skip) expect(runner.skip(testSimulation(), clock, sequences, () => ({ memory }))).toBe(true)
    else runner.update(testSimulation(), clock, sequences, () => ({ memory }))
    settleWalker(guide, map)
    settleWalker(guest, map)
  }
  return { guide, guest, blockers, advance, sequences, clock }
}

test('CUT-20 a move climbs a ramp in 241 ticks', () => {
  const { guide, advance, sequences } = scene([move])
  let expected = secondOrderAngleState()
  for (let tick = 1; tick <= 240; tick++) {
    advance()
    expect(sequences.runs).toHaveLength(1)
    expect(guide.position3D.y).toBeCloseTo((4.5 * (tick - 1)) / 240, 12)
    expect(guide.position3D.x).toBeCloseTo((6 * (tick - 1)) / 240, 12)
    expected = stepSecondOrderAngle(expected, Math.PI / 2, { frequency: 3, dampingRatio: 0.85 }, secondsFromTicks(1))
    expect(guide.turn).toEqual(expected)
    expect(guide.facing3D.x).toBeCloseTo(Math.sin(expected.value), 12)
    expect(guide.facing3D.z).toBeCloseTo(Math.cos(expected.value), 12)
  }
  advance()
  expect(sequences.runs).toHaveLength(0)
  for (const axis of ['x', 'y', 'z'] as const)
    expect(Object.is(guide.position3D[axis], map.positions3D[1]![axis])).toBe(true)
  expect(guide.position3D).not.toBe(map.positions3D[1])
  expect(guide.walk).toEqual(createWalk())
  expect(guide.from2D).toBeNull()
})

test('CUT-20 a bend changes edge speed and arrival faces from the start', () => {
  const { guide, advance } = scene([{ ...move, to: 'top' }], 30)
  for (let tick = 0; tick < 15; tick++) advance()
  expect(guide.position3D.x).toBe(5.6)
  advance()
  expect(guide.position3D).toEqual({ x: 6, y: 4.5, z: 0 })
  expect(guide.facing3D.x).toBeGreaterThan(0.99)
  advance()
  expect(guide.position3D).toEqual({ x: 6, y: 4.5, z: 0.5 })
  expect(guide.facing3D.x).toBeGreaterThan(0.9)
  expect(guide.facing3D.z).toBeGreaterThan(0)
  for (let tick = 0; tick < 14; tick++) advance()
  expect(guide.position3D.z).toBe(7.5)
  expect(guide.facing3D.z).toBeGreaterThan(0.99)
  advance()
  expect(guide.turn).toBeUndefined()
  expect(guide.position3D).toEqual(map.positions3D[2]!)
  expect(guide.facing3D).toEqual({ x: 0.6, y: 0, z: 0.8 })
})

test('CUT-21 skipping on every tick leaves both walkers as they finish naturally', () => {
  const moves: Steps = [
    move,
    { ...move, to: 'top' },
    {
      type: 'together',
      steps: [
        { ...move, to: 'foot' },
        { ...move, who: 'guest' },
      ],
    },
  ]
  expectSkipParity(moves.slice(0, 2))
  expectSkipParity(moves)
})

for (const to of ['top', 'roof']) {
  test(`CUT-21 a bent walk keeps its facing through a skipped move from top to ${to}`, () => {
    expectSkipParity([
      { ...move, to: 'top' },
      { ...move, to },
    ])
  })
}

function expectSkipParity(steps: Steps) {
  const watched = scene(steps, 30)
  while (watched.sequences.runs.length && watched.clock.tick < 100) watched.advance()
  expect(watched.sequences.runs).toHaveLength(0)
  for (let tick = 1; tick <= watched.clock.tick; tick++) {
    const skipped = scene(steps, 30)
    for (let before = 1; before < tick; before++) skipped.advance()
    skipped.advance(true)
    expect(skipped.sequences.runs).toHaveLength(0)
    expect(skipped.guide).toEqual(watched.guide)
    expect(skipped.guest).toEqual(watched.guest)
  }
}

test('CUT-20 converts speed without rounding the tick duration first', () => {
  const { guide, advance, blockers } = scene([move], 111)
  advance()
  expect(walkerFor(guide, map, blockers, 111).speed).toBe(3.7)
})

function gateTrace(closed: boolean) {
  const { guide, blockers, advance } = scene([move])
  setBlocker(blockers, 'gate', closed)
  const trace = []
  for (let tick = 0; tick < 4; tick++) {
    advance()
    trace.push(JSON.stringify(guide))
    if (closed) expect(guide.position3D).toEqual(map.positions3D[0]!)
  }
  setBlocker(blockers, 'gate', false)
  advance()
  expect(guide.position3D.x).toBeCloseTo(closed ? 0.025 : 0.1, 12)
  return Bun.hash(JSON.stringify([trace, guide]))
}

test('CUT-23 a closed gate waits and walking resumes on the first tick after opening', () => {
  for (const closed of [true, false]) expect(gateTrace(closed)).toBe(gateTrace(closed))
})

test('CUT-23 closing the next edge mid-walk leaves the guest at the bend', () => {
  const { guest, blockers, advance } = scene([{ ...move, who: 'guest', to: 'foot' }], 30)
  advance()
  advance()
  setBlocker(blockers, 'gate', true)
  for (let tick = 0; tick < 15; tick++) advance()
  expect(guest.position3D).toEqual(map.positions3D[1]!)
  expect(guest.walk.places).toEqual([])
})

function cornerTrace(save: 'none' | 'current' | 'older') {
  const { guide, advance } = scene([{ ...move, to: 'top' }], 30)
  const hashes = []
  for (let tick = 1; tick <= 32; tick++) {
    if (tick === 19 && save !== 'none') {
      Object.assign(guide, JSON.parse(JSON.stringify(guide)))
      if (save === 'older') delete guide.turn
    }
    const previous = guide.facing3D
    advance()
    if (save === 'older' && tick === 19) {
      expect(guide.facing3D.x).toBeCloseTo(previous.x, 12)
      expect(guide.facing3D.z).toBeCloseTo(previous.z, 12)
      expect(guide.turn!.velocity).toBeLessThan(0)
    }
    hashes.push(Bun.hash(JSON.stringify(guide)))
  }
  return hashes
}

test('walker corner turns replay and continue through current and older saves', () => {
  expect(cornerTrace('none')).toEqual(cornerTrace('current'))
  expect(cornerTrace('older')).toEqual(cornerTrace('older'))
})

test('facing crosses the angle boundary along the shorter arc', () => {
  const corner = createPathMap3D(paths, [{ x: 0, y: 0, z: 0 }, { x: -0.01, y: 0, z: -1 }, ...map.positions3D.slice(2)])
  const actor = createWalker(corner, 'foot', { x: 0.01, y: 0, z: -1 })
  actor.from2D = { ...actor.flat2D }
  actor.walk = { goal: 1, places: [0, 1], index: 0, version: 0 }
  for (let tick = 0; tick < 20; tick++) {
    settleWalker(actor, corner)
    expect(actor.facing3D.z).toBeLessThan(-0.999)
  }
  expect(actor.facing3D.x).toBeLessThan(0)
})
