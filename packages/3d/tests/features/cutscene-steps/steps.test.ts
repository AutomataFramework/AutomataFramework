import { expect, test } from 'bun:test'
import {
  cameraComponents3D,
  sceneKind3D,
  resolveScene3D,
  createCameras3D,
  createCutsceneCamera3D,
  cutsceneSteps3D,
  cutsceneStepNames3D,
  type CutsceneStepData3D,
  sceneRails3D,
  railPoint3D,
  endCutscene3D,
  camerasShot3D,
  cutsceneShot3D,
  cutsceneView3D,
} from '../../../src/scene.ts'
import room from '../../fixtures/cutscene/scene.json' with { type: 'json' }
import tour from '../../fixtures/cutscene/steps.json' with { type: 'json' }

const resolved = resolveScene3D(sceneKind3D({ components: cameraComponents3D }).parse(room))
const zero = { x: 0, y: 0, z: 0 }
const target = {
  body: 'player',
  position3D: zero,
  velocity3D: zero,
  facing3D: { ...zero, z: -1 },
  grounded: true,
  landed: 0,
}
const start = { position3D: { x: 1, y: 2, z: 4 }, target3D: zero, fieldOfView: 45 }
function game() {
  const cutscene = createCutsceneCamera3D()
  cutscene.shot = structuredClone(start)
  const state = { cutscene, cameras: createCameras3D(resolved), scene: { resolved, target, tick: 0, query: null } }
  return { ...state, steps: cutsceneSteps3D(() => state) }
}
const event = { tick: 10, player: 0 }
test('CUT-11 and CUT-12 the six names, exact cuts and a transformed mark', () => {
  const { steps, cutscene } = game()
  expect(Object.keys(steps)).toEqual([...cutsceneStepNames3D])
  expect(tour.steps.map((step) => step.name)).toEqual([...cutsceneStepNames3D])
  const cut = steps['camera.cut']
  const shot = { ...start, fieldOfView: 80 }
  expect(cut.run(event, shot, {})).toBe('done')
  expect(cutscene.shot).toEqual(shot)
  expect(cut.run({ tick: 11 }, { object: 'mark' }, {})).toBe('done')
  expect(cutscene).toEqual({
    holder: 'all',
    letGo: null,
    shot: { position3D: { x: 3, y: 5, z: 3 }, target3D: { x: 3, y: 5, z: 4 }, fieldOfView: 80 },
  })
  expect(() => cut.run(event, { object: 'gone' }, {})).toThrow('The scene has no object named "gone".')
})

function trace(first: number, ease = 'smooth') {
  const { steps, cutscene } = game()
  const own: CutsceneStepData3D = {}
  const params = tour.steps[1]!.params
  return Array.from({ length: 90 }, (_, index) => {
    expect(steps['camera.move'].run({ tick: first + index }, { ...params, ease }, own)).toBe(
      index === 89 ? 'done' : 'running',
    )
    const shot = cutscene.shot!
    const progress = (index + 1) / 90
    const share = ease === 'smooth' ? progress * progress * (3 - 2 * progress) : progress
    expect(shot.position3D).toEqual({ x: 1 + 6 * share, y: 2 + 6 * share, z: 4 + 5 * share })
    expect(shot.target3D).toEqual({ x: 3 * share, y: 4 * share, z: 5 * share })
    expect(shot.fieldOfView).toBe(45 + 20 * share)
    expect(own.elapsed).toBe(index + 1)
    return structuredClone({ shot, own })
  })
}

test('CUT-13 moves use only elapsed time and end exactly', () => {
  const smooth = trace(10)
  expect(smooth).toEqual(trace(10000))
  const straight = trace(10, 'straight')
  // Both curves cross at exactly one half.
  expect(smooth[43]).not.toEqual(straight[43])
  expect(smooth[44]).toEqual(straight[44])
  expect(smooth[45]).not.toEqual(straight[45])
})

function turn(degrees: number) {
  const { steps, cutscene } = game()
  const own = {}
  const around3D = { x: 1, y: 1, z: 0 }
  for (let tick = 1; tick <= 60; tick++) {
    steps['camera.orbit'].run({ tick }, { around3D, degrees, seconds: 1 }, own)
    const { x, y, z } = cutscene.shot!.position3D
    expect(Math.abs(Math.hypot(x - 1, z) - 4)).toBeLessThan(1e-9)
    expect(y).toBe(2)
  }
  expect(cutscene.shot!.target3D).toEqual(around3D)
  return cutscene.shot!.position3D
}

test('CUT-14 turns preserve radius and height in either direction', () => {
  const full = turn(360)
  expect(full.x).toBeCloseTo(1, 9)
  expect(full.z).toBeCloseTo(4, 9)
  const right = turn(40),
    left = turn(-40)
  expect(right.x).toBeLessThan(1)
  expect(right.x).toBeCloseTo(2 - left.x, 9)
  expect(right.z).toBeCloseTo(left.z, 9)
})

test('CUT-15 rail uses world points and the authored interval', () => {
  const { steps, cutscene } = game()
  const ride = steps['camera.rail']
  const rail = sceneRails3D(resolved)[0]!
  const own = {}
  for (let tick = 1; tick <= 60; tick++) {
    ride.run({ tick }, tour.steps[3]!.params, own)
    expect(cutscene.shot).toEqual({ ...start, position3D: railPoint3D(rail, 0.25 + 1.5 * (tick / 60)) })
  }
  ride.finish(event, { rail: 'track', seconds: 1 }, {})
  expect(cutscene.shot!.position3D).toEqual(railPoint3D(rail, 2))
  expect(() => ride.run(event, { rail: 'missing', seconds: 1 }, {})).toThrow('The scene has no rail named "missing".')
})

test('CUT-16 timed and immediate handovers settle on the named and play cameras', () => {
  for (const seconds of [0, 0.5, undefined]) {
    const { steps, cutscene, cameras, scene } = game()
    for (const name of ['camera.blend', 'camera.reset'] as const) {
      const forced = name === 'camera.blend' ? 'balcony' : null
      const own = {}
      const ticks = Math.max(1, (seconds ?? 0.6) * 60)
      for (let tick = 1; tick <= ticks; tick++) {
        expect(steps[name].run({ tick }, { ...(forced ? { camera: forced } : {}), seconds }, own)).toBe(
          tick === ticks ? 'done' : 'running',
        )
        expect(cameras.forced).toBe(forced)
        expect(cameras.active).toBe(forced ?? 'play')
        endCutscene3D(cutscene, cameras, true, scene)
        if (tick === ticks / 2) {
          expect(cutscene.letGo).toEqual({ ticks, elapsed: tick })
          expect(cutsceneShot3D(cutscene, camerasShot3D(cameras))).toMatchObject(cutsceneView3D(cutscene, cameras))
        }
      }
      expect(cutscene.shot).toBeNull()
      expect(cutscene.letGo).toBeNull()
      const play = camerasShot3D(cameras)
      expect(cutsceneShot3D(cutscene, play)).toBe(play)
      expect(cutsceneShot3D({ ...cutscene, shot: start, letGo: { ticks: 0, elapsed: 0 } }, play)).toBe(play)
    }
  }
  expect(() => game().steps['camera.blend'].finish(event, { camera: 'gone' }, {})).toThrow(
    'The scene has no camera named "gone".',
  )
})

for (const [index, name] of cutsceneStepNames3D.entries()) {
  test('CUT-17 finish before and at every tick of ' + name, () => {
    const { params } = tour.steps[index]!
    const { steps, cutscene, cameras, scene } = game()
    const own: CutsceneStepData3D = {}
    const snapshots = [structuredClone({ own, cutscene, cameras })]
    for (let tick = 1; tick <= 90; tick++) {
      const result = steps[name].run({ ...event, tick }, params, own)
      endCutscene3D(cutscene, cameras, true, scene)
      snapshots.push(structuredClone({ own, cutscene, cameras }))
      if (result === 'done') break
      expect(tick).toBeLessThan(90)
    }
    for (const [tick, state] of snapshots.entries()) {
      cutsceneSteps3D(() => ({ ...state, scene }))[name].finish({ ...event, tick }, params, state.own)
      expect(state.cutscene).toEqual(cutscene)
      expect(state.cameras.forced).toBe(cameras.forced)
    }
  })
}
