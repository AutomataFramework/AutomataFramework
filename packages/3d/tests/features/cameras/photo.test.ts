import { expect, mock, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import {
  createRuleManager,
  createSimulationHost,
  defineGame,
  distance3D,
  drawFrame,
  gameFromPlan,
  hashState,
  newState,
  openRenderer,
  seededRandom,
  simulationOf,
  step,
  subtract3D,
} from '@automataframework/core'
import { createSequenceRunner } from '../../../../extensions/src/entries/sequences.ts'
import { loadPhysics3D, worldQuery3D } from '../../../../physics/src/index.ts'
import { drawBox, module3D, plainLook } from '../../../src/index.ts'
import {
  cameraRig3D,
  cameras3D,
  createOrbitCamera,
  flyPhotoCamera,
  openPhotoCamera,
  releaseCamera3D,
  setPhotoCamera,
  updateOrbitCamera,
  useCamera3D,
  type CameraRig,
  type PhotoCamera,
} from '../../../src/scene.ts'
import type { FrameView3D } from '../../../src/render-graph/types.ts'
import { manifest, orbitRoom } from '../../fixtures/orbit-room/game.ts'
import { openView } from '../../lib/reference-view.ts'
import { host, idle, mark, point } from '../camera/play.ts'
import { photoReplay } from './replay.ts'

mock.module('../../../src/stage/open.ts', () => ({ openView }))

const anchor = point(0, 2)
const zero = { x: 0, y: 0 }
const forward = { move: { x: 0, y: -1 }, rise: 0, look: zero }
const rig: CameraRig = {
  id: 'view',
  mode: 'fixed',
  pose: {
    position3D: point(0, 2, 2),
    target3D: anchor,
    yaw: 0,
    pitch: 0,
    projection: { type: 'perspective', fieldOfView: 65 },
  },
}
const start = { players: 1, seed: 17 }

test('flight uses the configured stick and movement speeds and leaves the source shot alone', () => {
  const settings = cameras3D({ look: { stickSpeed: { x: 90, y: 30 } }, photo: { radius: 10, speed: 5 } })
  const camera = openPhotoCamera(rig)
  expect(camera.pose).toEqual(rig.pose)
  const { pose } = flyPhotoCamera(camera, { ...forward, look: { x: 1, y: -1 }, rise: 1 }, 1, anchor, null, settings)
  expect(pose.position3D.x).toBeCloseTo(5)
  expect(pose.position3D.y).toBe(7)
  const aim = subtract3D(pose.target3D, pose.position3D)
  expect(aim.x).toBeCloseTo(Math.sqrt(3))
  expect(aim.y).toBeCloseTo(1)
  expect(aim.z).toBeCloseTo(0)
  expect(rig.pose.position3D).toEqual(point(0, 2, 2))
})

test('1,000 seeded pushes along the sphere cannot move the eye beyond its reach', () => {
  const settings = cameras3D({ photo: { radius: 4 } })
  const random = seededRandom(398)
  const camera = openPhotoCamera(rig)
  flyPhotoCamera(camera, forward, 3, anchor, null, settings)
  expect(camera.pose.position3D.z).toBe(-4)
  for (let index = 0; index < 1000; index++) {
    const before = camera.pose.position3D
    const push = { move: { x: random() * 2 - 1, y: -1 }, rise: random() * 2 - 1, look: zero }
    flyPhotoCamera(camera, push, 0.1, anchor, null, settings)
    expect(distance3D(camera.pose.position3D, anchor)).toBeLessThanOrEqual(4 + 1e-12)
    expect(distance3D(camera.pose.position3D, before)).toBeGreaterThan(0)
  }
})

test('1,000 seeded pushes stop at room walls, including the south wall faded by orbit', async () => {
  using own = createSimulationHost()
  newState(orbitRoom(await loadPhysics3D()), start, own)
  const simulation = simulationOf(own)!
  const query = worldQuery3D(simulation)
  const settings = cameras3D({ orbit: { pitch: 0 }, photo: { radius: 20 } })
  const orbit = createOrbitCamera(settings)
  const { headHeight, armRadius } = settings.shoulder
  const target = {
    body: 'player',
    position3D: point(0, 2 - headHeight, 4),
    velocity3D: point(0),
    facing3D: point(0, 0, -1),
    grounded: true,
    landed: 0,
  }
  const input = { target, recenter: false, fadeable: ['south'], look: { stick: zero, drag: zero, mouse: zero } }
  updateOrbitCamera(simulation, orbit, input, query, 1, settings)
  expect(orbit.fades.south).toBeLessThan(1)
  const random = seededRandom(84)
  const camera = openPhotoCamera(rig)
  const hit = query.sweep(camera.pose.position3D, point(0, 2, 15), armRadius)!
  expect(hit.body).toBe('south')
  for (let index = 0; index < 1000; index++) {
    const angle = index ? random() * 2 * Math.PI : 0
    const move = { x: Math.sin(angle), y: Math.cos(angle) }
    flyPhotoCamera(camera, { move, rise: 0, look: zero }, 8, anchor, query, settings)
    const { x, z } = camera.pose.position3D
    if (!index) expect(z).toBeCloseTo(2 + hit.distance - armRadius, 5)
    expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(7.5 - armRadius + 1e-5)
  }
})

test('the lens, roll, focus and exposure clamp at both limits and a bad filter rejects the whole patch', () => {
  const camera = openPhotoCamera(rig)
  for (const filter of ['mono', 'sepia', 'warm', 'cool', 'vivid', 'none'])
    expect(setPhotoCamera(camera, { filter }).filter).toBe(filter)
  setPhotoCamera(camera, {
    roll: 120,
    fieldOfView: 110,
    focusDistance: 60,
    focusStrength: 2,
    exposure: 3,
    filter: 'warm',
  })
  expect(camera).toMatchObject({ roll: 90, focusDistance: 50, focusStrength: 1, exposure: 2, filter: 'warm' })
  expect(camera.pose.projection).toEqual({ type: 'perspective', fieldOfView: 100 })
  setPhotoCamera(camera, { roll: -100, fieldOfView: 10, focusDistance: 0, focusStrength: -1, exposure: -3 })
  expect(camera).toMatchObject({ roll: -90, focusDistance: 0.5, focusStrength: 0, exposure: -2, filter: 'warm' })
  expect(camera.pose.projection).toEqual({ type: 'perspective', fieldOfView: 20 })
  const before = structuredClone(camera)
  expect(() => setPhotoCamera(camera, { filter: 'constructor', fieldOfView: 40, roll: 0 })).toThrow()
  expect(camera).toEqual(before)
  expect(rig.pose.projection).toEqual({ type: 'perspective', fieldOfView: 65 })
})

test('a sequence takes priority and returns the same pose, then releasing photo blends back', async () => {
  const director = createSequenceRunner(createRuleManager(), [
    {
      id: 'film',
      kind: 'sequence',
      format: 3,
      steps: [{ id: 'cut', type: 'camera3D', shot: { shot: mark(8), priority: 10, blendTicks: 0 }, ticks: 2 }],
    },
  ])
  using own = await host({})
  const game = gameFromPlan(defineGame({ modules: [module3D({ looks: [plainLook()] }), director] }))
  const state = newState(game, start, own)
  const simulation = simulationOf(own)!
  const next = () => {
    step(game, state, [idle()])
    return cameraRig3D(simulation, 'view')
  }
  expect(() => useCamera3D(simulation, { mode: 'photo', shot: mark(1) })).toThrow('Choose one camera')
  const base = useCamera3D(simulation, { shot: mark(4), blendTicks: 0 })
  const held = next().pose
  const photo = useCamera3D(simulation, { mode: 'photo', priority: 5 })
  expect(next()).toMatchObject({ mode: 'photo', pose: held })
  releaseCamera3D(simulation, base)
  director.start(simulation, 'film')
  expect(next().pose.position3D.x).toBe(8)
  expect(next().mode).toBe('fixed')
  expect(next()).toMatchObject({ mode: 'photo', pose: held })
  releaseCamera3D(simulation, photo, { blendTicks: 2, ease: 'straight' })
  expect(next().pose.position3D.x).toBe(2)
  expect(next().pose.position3D.x).toBe(0)
})

test('recorded rules pause only running scenes and restore at identical ticks and hashes with or without flight', async () => {
  const flying = await photoReplay(true)
  expect(flying.recorded).toEqual([
    [1, 'open'],
    [4, 'close'],
  ])
  expect(await photoReplay(false)).toEqual(flying)
  const node = execFileSync('node', [join(import.meta.dirname, 'replay.ts')], { encoding: 'utf8' })
  expect(JSON.parse(node)).toEqual(flying)
})

test('only an open photo on the winning rig replaces the drawn camera and disables wall fading', async () => {
  using own = await host({ aim: 'HardLookAtAim' })
  const frames: FrameView3D[] = []
  let photo: PhotoCamera | undefined
  const times: number[] = []
  const settings = cameras3D({ photo: { speed: 2 } })
  let open = false
  const game = gameFromPlan(
    defineGame({
      modules: [
        module3D({
          looks: [plainLook('plain', (frame) => frames.push(frame))],
          photoCamera(current, milliseconds) {
            const seconds = (milliseconds - (times.at(-1) ?? milliseconds)) / 1000
            times.push(milliseconds)
            if (!open) return
            photo ??= setPhotoCamera(openPhotoCamera(current), {
              roll: 90,
              fieldOfView: 80,
              focusDistance: 7,
              focusStrength: 0.6,
            })
            return flyPhotoCamera(photo, forward, seconds, point(0), null, settings)
          },
        }),
      ],
      systems: {
        onTick: [
          (simulation) => {
            cameraRig3D(simulation, 'view')
          },
        ],
        onPrepare: [(_, renderer) => drawBox(renderer, { position3D: point(0), fade: 0.3 })],
      },
    }),
  )
  const state = newState(game, start, own)
  const simulation = simulationOf(own)!
  using renderer = await openRenderer(simulation.plan, {
    host: own,
    parent: {} as HTMLElement,
    canvas: { style: {} } as HTMLCanvasElement,
    manifest,
    read: async () => new Blob(),
  })
  const next = (milliseconds = 1045) => {
    step(game, state, [idle()])
    const before = hashState(state)
    drawFrame(simulation, renderer, milliseconds)
    expect(hashState(state)).toBe(before)
    return frames.at(-1)!
  }
  expect(next().photo).toBe(false)
  const request = useCamera3D(simulation, { mode: 'photo' })
  expect(next(45).photo).toBe(false)
  open = true
  const frame = next()
  expect(frame.photo).toBe(true)
  expect(frame.camera).toMatchObject({ focusDistance: 7, focusStrength: 0.6 })
  expect(frame.fading).toBe(false)
  expect(frame.draws.solid.draws).toHaveLength(1)
  expect(frame.camera.up3D!.x).toBeCloseTo(1)
  expect(frame.camera.position3D).toEqual(point(0, 0, 2))
  expect(frame.camera.projection).toEqual({ type: 'perspective', fieldOfView: 80 })
  const cut = useCamera3D(simulation, { shot: mark(7), priority: 3, blendTicks: 0 })
  expect(next().photo).toBe(false)
  releaseCamera3D(simulation, cut)
  expect(next().photo).toBe(true)
  photo!.pose.position3D.z = 10
  releaseCamera3D(simulation, request, { blendTicks: 2 })
  const returning = next()
  expect(returning).toMatchObject({ photo: false, fading: true })
  expect(returning.camera.position3D.z).toBeCloseTo(3)
  expect(next().camera.position3D.z).toBeCloseTo(4)
  expect(times).toEqual([45, 1045, 1045])
  const director = simulation.plan.camera3D!
  director.use(simulation, 'scene', { mode: 'fixed', blendTicks: 0 })
  expect(next().camera.cutscene).toBe(true)
  director.release(simulation, 'scene', { blendTicks: 0 })
  expect(next().camera.cutscene).toBeUndefined()
})
