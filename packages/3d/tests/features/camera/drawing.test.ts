import { cameraAxes } from '../../../src/cameras/camera.ts'
import { prepareSway } from '../../../src/cameras/sway/state.ts'
import { drawnShotFor } from '../../../src/cameras/shake.ts'
import { cameraState3D } from '../../../src/camera-rig/rig.ts'
import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import {
  dot,
  drawFrame,
  hashState,
  headBob,
  playerFieldOfView,
  setHeadBob,
  setPlayerFieldOfView,
  setMotion,
  Events,
  newState,
  openRenderer,
  rendererHost,
  simulationOf,
  step,
  takeFeedback,
  type WorldQuery3D,
} from '@automataframework/core'
import { camera, drawnCameraFades, render } from '../../../src/index.ts'
import {
  addCameraTargetSource,
  createFollowLookCamera,
  followLookShot,
  followTarget,
  path3D,
  pathPoint3D,
  releaseCamera3D,
  resolveScene,
  useCamera3D,
} from '../../../src/scene.ts'
import { actor, game, host, idle, picture, play, point, mark, start } from './play.ts'

async function run(settings: object, query: WorldQuery3D | null = null, seed = start.seed) {
  const own = await host(settings)
  const live = game(query)
  const state = newState(live, { ...start, seed }, own)
  const simulation = simulationOf(own)!
  const renderer = await openRenderer(simulation.plan, { parent: {} as HTMLElement })
  function draw(progress = 1) {
    drawFrame(simulation, renderer, 0, progress)
    const saved = simulation.shared(cameraState3D).state.current!.pose
    camera(renderer, saved)
    const { rig, shot } = picture(renderer)
    return { saved, rig, shot }
  }
  function next() {
    step(live, state, [idle(), idle()])
    return draw()
  }
  return {
    simulation,
    renderer,
    next,
    draw,
    [Symbol.dispose]() {
      renderer.destroy()
      own.destroy()
    },
  }
}

test('plain requests blend and shake through the existing renderer without a virtual camera', async () => {
  using view = await run({ extensions: [] })
  view.next()
  const request = useCamera3D(view.simulation, { shot: mark(4), blendTicks: 4, ease: 'straight' })
  view.simulation.trigger(Events.hit)
  for (let tick = 1; tick <= 4; tick++) {
    const frame = view.next()
    expect(frame.rig).toBeUndefined()
    expect(drawnCameraFades(view.renderer)).toEqual({})
    expect(frame.shot).toBe(frame.saved)
    expect(frame.shot.position3D.x).toBe(tick)
  }
  expect(takeFeedback(view.simulation)).toContainEqual({ type: 'shake', strength: 0.8 })
  releaseCamera3D(view.simulation, request, { blendTicks: 2 })
  expect(view.next().shot.position3D.x).toBe(2)
})
test('orbit follows the saved target with damping and settles exactly', async () => {
  using view = await run({ mode: 'orbit', target: 'actor.position3D', body: 'OrbitFollowBody', aim: 'HardLookAtAim' })
  const first = view.next()
  expect(first.rig).toBeDefined()
  expect(first.shot).toBe(first.saved)
  view.simulation.shared(actor).position3D.x = 3
  expect(view.next().saved.position3D.x).toBe(first.saved.position3D.x)
  const moving = view.next()
  expect(moving.shot.position3D.x).toBeLessThan(moving.saved.position3D.x)
  expect(moving.shot.target3D.x).toBeCloseTo(moving.saved.target3D.x)
  for (let tick = 0; tick < 180; tick++) view.next()
  const settled = view.next()
  expect(settled.shot).toBe(settled.saved)
})
test('a dolly follows the saved place of a smooth rail and aims at its mark', async () => {
  using view = await run({ body: 'SplineDollyBody', aim: 'HardLookAtAim' })
  useCamera3D(view.simulation, { rail: { id: 'track', ticks: 16, aim3D: point(3) }, ease: 'straight' })
  const path = view.simulation.content(path3D, 'track')
  for (let tick = 1; tick <= 16; tick++) {
    const frame = view.next()
    expect(frame.shot.position3D).toEqual(pathPoint3D(path, tick / 8))
    expect(frame.shot.target3D).toEqual(point(3))
  }
})
test('first person pan and tilt use saved angles', async () => {
  using view = await run({ mode: 'firstPerson', aim: 'PanTiltAim', yaw: 41, pitch: -17 })
  const frame = view.next()
  expect(frame.rig).toBeDefined()
  expect(frame.rig?.saved).toBe(frame.saved)
  expect(frame.shot).toMatchObject({ ...frame.saved, shakeMode: 'rotate', near: 0.05 })
  expect(frame.saved.yaw).toBeCloseTo(41)
  expect(frame.saved.pitch).toBeCloseTo(-17)
})
test('follow zoom holds the framing width as the camera moves closer', async () => {
  using view = await run({ extensions: ['FollowZoomExtension'] })
  view.next()
  useCamera3D(view.simulation, { shot: mark(0, 2), blendTicks: 0 })
  const lens = view.next().shot.projection
  expect(lens?.type === 'perspective' && lens.fieldOfView).toBeCloseTo(
    (2 * Math.atan(2 * Math.tan((25 * Math.PI) / 180)) * 180) / Math.PI,
  )
})
test('orthographic follow zoom keeps the initial height when a closer shot requests a taller lens', async () => {
  using view = await run({ projection: { type: 'orthographic', height: 6 }, extensions: ['FollowZoomExtension'] })
  view.next()
  const shot = { ...mark(0, 2), projection: { type: 'orthographic' as const, height: 10 } }
  useCamera3D(view.simulation, { shot, blendTicks: 0 })
  const frame = view.next()
  expect(frame.saved.projection).toEqual(shot.projection)
  expect(frame.shot.projection).toEqual({ type: 'orthographic', height: 6 })
})
test('a named volume confines the picture without changing the saved eye', async () => {
  using view = await run({ extensions: ['ConfinerExtension'] })
  const scene = resolveScene({
    id: 'room',
    kind: 'scene3D',
    format: 2,
    objects: [{ id: 'view', region: { shape: 'box', size3D: point(6, 6, 6) } }],
  })
  Object.assign(view.renderer.shared(render), { scene })
  const frame = view.next()
  expect(frame.saved.position3D.z).toBe(4)
  expect(frame.shot.position3D.z).toBe(3)
})
test('a spherical confiner uses its world centre and largest scale', async () => {
  using view = await run({ extensions: ['ConfinerExtension'] })
  const scene = resolveScene({
    id: 'room',
    kind: 'scene3D',
    format: 2,
    objects: [
      { id: 'view', position3D: point(0, 0, 1), scale3D: point(1, 2, 1), region: { shape: 'sphere', radius: 1 } },
    ],
  })
  Object.assign(view.renderer.shared(render), { scene })
  const frame = view.next()
  expect(frame.saved.position3D.z).toBe(4)
  expect(frame.shot.position3D.z).toBeCloseTo(3)
})
test('the collision arm shortens the final shot before the wall fade sweep', async () => {
  const ends: number[] = []
  using view = await run(
    { aim: 'HardLookAtAim' },
    {
      ground: () => null,
      sight: () => null,
      areasAt: () => [],
      sweep(_, to, _radius, ask) {
        const prop = ask?.mask?.includes('props')
        if (prop) ends.push(to.z)
        const body = prop ? 'tree' : 'wall'
        return ask?.skip?.includes(body)
          ? null
          : { body, distance: 2.3, position3D: point(0), normal3D: point(1), ground: 'stone' }
      },
    },
  )
  const frame = view.next()
  expect(frame.shot.position3D.z).toBeCloseTo(2)
  expect(ends[0]).toBeCloseTo(2)
  expect(drawnCameraFades(view.renderer).tree).toBeCloseTo(11 / 12)
  expect(view.draw().rig?.fades.tree).toBeCloseTo(11 / 12)
  expect(view.next().rig?.fades.tree).toBeCloseTo(10 / 12)
})
test('the saved priority winner blends for exactly four ticks', async () => {
  using view = await run({ aim: 'HardLookAtAim' })
  view.next()
  useCamera3D(view.simulation, { shot: mark(4), priority: 5, blendTicks: 4, ease: 'straight' })
  useCamera3D(view.simulation, { shot: mark(-2), priority: 2, blendTicks: 0 })
  for (let tick = 1; tick <= 4; tick++) expect(view.next().shot.position3D.x).toBe(tick)
})
test('feel impulse and noise use the simulation seed and fractional tick, and obey less motion', async () => {
  using first = await run({ aim: 'HardLookAtAim' })
  using second = await run({ aim: 'HardLookAtAim' }, null, 22)
  for (const view of [first, second]) {
    view.next()
    view.simulation.trigger(Events.hit)
    view.next()
  }
  function drawn(view: typeof first, progress: number) {
    const { shot, saved } = view.draw(progress)
    expect(shot).toBe(saved)
    return drawnShotFor(view.renderer, shot, [320, 180], { card: false, photo: false })
  }
  const full = drawn(first, 0.5)
  expect(drawn(first, 0.5)).toEqual(full)
  expect(drawn(second, 0.5).position3D.x).not.toBe(full.position3D.x)
  expect(drawn(first, 1).position3D).not.toEqual(full.position3D)
  const { shot } = first.draw(0.5)
  for (const frame of [
    { card: true, photo: false },
    { card: false, photo: true },
  ])
    expect(drawnShotFor(first.renderer, shot, [320, 180], frame)).toBe(shot)
  const wide = drawnShotFor(first.renderer, shot, [320, 180], {
    card: false,
    photo: false,
    view: { left: -600, right: 320, top: 0, bottom: 180 },
  })
  expect(wide.position3D).toEqual(shot.position3D)
  expect(wide.up3D).toEqual(full.up3D)
  rendererHost(first.renderer).motion = 1
  const less = drawn(first, 0.5)
  expect(less.position3D.x).toBeCloseTo(full.position3D.x / 2, 9)
  expect(less.up3D?.x).toBe(0)
  rendererHost(first.renderer).motion = 2
  expect(drawn(first, 0.5)).toBe(shot)
})

for (const mode of ['firstPerson', 'orbit', 'shoulder'] as const) {
  test(mode + ' receives half shake and no roll at reduced motion', async () => {
    using view = await run({ mode })
    view.next()
    view.simulation.trigger(Events.hit)
    view.next()
    const tracking = createFollowLookCamera(mode)
    tracking.yaw = 0
    tracking.pitch = 0
    const draw = (motion: 0 | 1) => {
      setMotion(motion, rendererHost(view.renderer))
      view.draw(0.5)
      const shot = followLookShot(tracking, undefined, motion)
      const drawn = drawnShotFor(view.renderer, shot, [320, 180], { card: false, photo: false })
      const { position3D, target3D, up3D } = drawn
      const shake =
        mode === 'firstPerson'
          ? Math.atan2(target3D.x - position3D.x, position3D.z - target3D.z)
          : position3D.x - shot.position3D.x
      return { shake, roll: dot(up3D!, cameraAxes({ position3D, target3D }).right) }
    }
    const full = draw(0)
    const reduced = draw(1)
    expect(Math.abs(full.shake)).toBeGreaterThan(0.0001)
    expect(reduced.shake).toBeCloseTo(full.shake / 2, 7)
    expect(reduced.roll).toBeCloseTo(0, 8)
  })

  test(mode + ' removes dip and widening only from the drawn pose', async () => {
    using view = await run({ mode, format: 4 })
    const { simulation } = view
    const target = followTarget(point(0), point(0, 0, -1), point(10))
    addCameraTargetSource(simulation, () => target)
    const id = useCamera3D(simulation, { mode, target: simulation.spawn(), blendTicks: 0 })
    for (let tick = 0; tick < 10; tick++) view.next()
    target.landed = 10
    view.next()
    target.landed = 0
    view.next()
    const tracking = simulation.shared(cameraState3D).state.drives[id]!.camera!
    expect(tracking.dip.value).toBeLessThan(0)
    expect(tracking.widen.value).toBeGreaterThan(0)
    const rest = followLookShot(tracking, undefined, 1)
    const before = hashState(view.simulation)
    for (const motion of [1, 2] as const) {
      setMotion(motion, rendererHost(view.renderer))
      const { shot } = view.draw()
      expect(shot.position3D.y).toBeCloseTo(rest.position3D.y)
      expect(shot.target3D.y).toBeCloseTo(rest.target3D.y)
      expect(shot.projection).toEqual({ type: 'perspective', fieldOfView: rest.fieldOfView! })
      expect(hashState(view.simulation)).toBe(before)
    }
  })
}

test('the same impact reaches the drawn shot with and without the camera adapter', async () => {
  using direct = await run({ extensions: [] })
  using adapted = await run({ aim: 'HardLookAtAim' })
  const frames = [direct, adapted].map((view) => {
    view.next()
    view.simulation.trigger(Events.hit)
    const { shot } = view.next()
    const drawn = drawnShotFor(view.renderer, shot, [320, 180], { card: false, photo: false })
    expect(drawn.position3D).not.toEqual(shot.position3D)
    return drawn
  })
  expect(frames[0]).toEqual(frames[1])
})
test('a body, shake and blend replay, load and roll back eight ticks identically in V8 and JavaScriptCore', async () => {
  const result = await play()
  const node = JSON.parse(execFileSync('node', [join(import.meta.dirname, 'play.ts')], { encoding: 'utf8' }))
  expect(node.hash).toBe(result.hash)
})

test('shoulder following starts at the saved shoulder and its arm settles at rest', async () => {
  using view = await run({ mode: 'shoulder', target: 'actor.position3D', body: 'OrbitFollowBody' })
  const first = view.next()
  expect(first.shot).toBe(first.saved)
  view.simulation.shared(actor).position3D.x = 4
  expect(view.next().saved.position3D.x).toBe(first.saved.position3D.x)
  const moving = view.next()
  expect(moving.shot.position3D.x).toBeLessThan(moving.saved.position3D.x)
  for (let tick = 0; tick < 180; tick++) view.next()
  const settled = view.next()
  expect(settled.shot).toBe(settled.saved)
})

test('player preferences affect the drawn lens and stride bob without changing aim or the saved game', async () => {
  using view = await run({ mode: 'firstPerson' })
  const { renderer, simulation } = view
  const own = rendererHost(renderer)
  const { shot, saved } = view.next()
  const before = hashState(simulation)
  expect(headBob(renderer)).toBe(true)
  expect(playerFieldOfView(own)).toBeUndefined()
  const sway = { ...shot.sway!, pace: 1, roll: 0.03, stridePhase: 1 }
  const draw = (tick: number, active = 'first') => {
    prepareSway(renderer, tick, active, false)
    return drawnShotFor(renderer, { ...shot, sway }, [320, 180], { card: false, photo: false })
  }
  setPlayerFieldOfView(30, own)
  expect(playerFieldOfView(renderer)).toBe(55)
  expect(draw(1).projection).toEqual({ type: 'perspective', fieldOfView: 55 })
  setPlayerFieldOfView(110, own)
  expect(playerFieldOfView(renderer)).toBe(80)
  for (let tick = 2; tick < 100; tick++) draw(tick)
  const bottom = draw(100)
  expect(bottom).toEqual(draw(100))
  expect(bottom.position3D.y).toBeCloseTo(shot.position3D.y - 0.028, 5)
  expect(bottom.position3D.x).toBeCloseTo(shot.position3D.x - 0.016 * Math.SQRT1_2, 5)
  expect(bottom.projection).toEqual({ type: 'perspective', fieldOfView: 80 })
  const wide = drawnShotFor(
    renderer,
    {
      ...shot,
      projection: { type: 'perspective', fieldOfView: 76 },
      playerFieldOfView: { base: 68, most: 78 },
    },
    [320, 180],
    { card: false, photo: false },
  )
  expect(wide.projection).toEqual({ type: 'perspective', fieldOfView: 78 })
  setPlayerFieldOfView(undefined, own)
  setHeadBob(false, own)
  expect(headBob(renderer)).toBe(false)
  sway.nod = 0.04
  const still = draw(101)
  expect(still.position3D).toEqual(shot.position3D)
  expect(still.up3D!.x).toBeCloseTo(bottom.up3D!.x, 5)
  expect(still.up3D!.x).toBeGreaterThan(0)
  expect(still.target3D.y).toBeLessThan(shot.target3D.y)
  expect(still).toEqual(draw(101))
  expect(still.projection).toEqual(saved.projection)
  sway.nod = 0
  expect(draw(102).target3D.y).toBeLessThan(still.target3D.y)
  expect(draw(103, 'cut').up3D!.x).toBeCloseTo(0)
  const caught = draw(200, 'cut')
  draw(1, 'cut')
  expect(draw(9, 'cut')).toEqual(caught)
  drawnShotFor(renderer, mark(0), [320, 180], { card: false, photo: false })
  expect(draw(10, 'cut').up3D!.x).toBeCloseTo(0)
  setMotion(1, own)
  expect(view.draw().shot.sway).toBeUndefined()
  expect(hashState(simulation)).toBe(before)
})

test('the drawn rig resolves the mask subject and carries it across blends and arm recovery', async () => {
  using view = await run({ shoulder: { shoulder: 0.01 } })
  const { simulation } = view
  const actorId = simulation.spawn()
  addCameraTargetSource(simulation, () => followTarget(point(0), point(0, 0, -1)))
  useCamera3D(simulation, { mode: 'firstPerson', target: actorId, blendTicks: 0 })
  const first = view.next()
  expect(first.shot.mask?.subject).toBe(actorId)
  expect(first.saved).not.toHaveProperty('mask')
  expect(first.saved).not.toHaveProperty('sway')
  const orbit = useCamera3D(simulation, { mode: 'orbit', target: actorId, blendTicks: 2 })
  for (let tick = 0; tick < 4; tick++) {
    const frame = view.next()
    expect(frame.shot.mask?.subject).toBe(actorId)
    expect(frame.shot.sway).toBeUndefined()
  }
  releaseCamera3D(simulation, orbit, { blendTicks: 3 })
  const back = view.next()
  expect(back.shot.mask?.subject).toBe(actorId)
  expect(back.shot.shakeMode).toBe('rotate')
})
