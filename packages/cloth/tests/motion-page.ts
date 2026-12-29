import {
  cosine,
  createEngine,
  createSimulationHost,
  multiplyQuaternions,
  newState,
  setMotion,
  sine,
  type Game,
  type Manifest,
} from '@automataframework/core'
import {
  camera,
  clear3D,
  drawFigure,
  light,
  plainLook,
  setSecondaryMotion,
  type BoneRows,
  type SecondaryFigure,
  type SecondaryMotion,
} from '@automataframework/3d'
import { vintageLook } from '@automataframework/3d/vintage'
import { modernLook } from '@automataframework/3d/modern'
import { clips, placeFigure, playClip3D, pose, rig, spawnFigure, stepFigures } from '@automataframework/3d/scene'
import { EventDispatcher } from 'three/webgpu'
import { fixtureRenderer } from '../../3d/tests/lib/renderer.ts'
import { fixtureStage } from '../../3d/tests/lib/stage.ts'
import { beginDeformation } from '../../3d/src/figure-draw/deform/deformers.ts'
import { legacyMotion } from '../../../tests/lib/legacy-motion.ts'
import { provider } from '../src/provider.ts'
import { seed, frames, takes } from './motion-log.ts'

function trackListeners() {
  let total = 0
  const prototype = EventDispatcher.prototype
  for (const method of ['addEventListener', 'removeEventListener'] as const) {
    const original = prototype[method]
    Object.defineProperty(prototype, method, {
      value(this: EventDispatcher, type: string, listener: unknown) {
        const present = () => Reflect.apply(prototype.hasEventListener, this, [type, listener])
        const before = present()
        Reflect.apply(original, this, [type, listener])
        if (before !== present()) total += before ? -1 : 1
      },
    })
  }
  return () => total
}
let listeners: () => number
const rotation = (angle: number) => ({ x: 0, y: sine(angle / 2), z: 0, w: cosine(angle / 2) })
const cameras = {
  pair: [0, 0.92, 3.25],
  scalp: [0.38, 1.53, 0.65],
  rear: [0.22, 1.37, -1.22],
  side: [1.15, 1.4, 0.16],
  hems: [0, 0.79, -2.7],
} as const

export function legacyPlayback() {
  const legacy = new Map<SecondaryFigure, ReturnType<typeof legacyMotion>>()
  return {
    step(figure: SecondaryFigure, bones: BoneRows, tick: number, wind: number, offsets: Float32Array) {
      let simulate = legacy.get(figure)
      if (!simulate) {
        simulate = legacyMotion(figure)
        legacy.set(figure, simulate)
      }
      simulate(bones, tick, wind, offsets)
    },
    release(figure: SecondaryFigure) {
      legacy.delete(figure)
    },
    clear() {
      legacy.clear()
    },
  }
}

async function open(look: string, quality: 'low' | 'medium' | 'high' | 'ultra') {
  const own = createSimulationHost()
  const engine = createEngine()
  const cast: Pick<Manifest, 'content' | 'assets'> = await (await fetch('cast.json')).json()
  const stage = await fixtureStage(
    { looks: [look === 'modern' ? modernLook() : look === 'vintage' ? vintageLook() : plainLook()] },
    own,
  )({
    parent: document.body,
    pixelArt: false,
    manifest: {
      ...cast,
      format: 1,
      id: 'strands',
      name: 'Strands',
      languages: ['en'],
      start: 'play',
      size: [320, 180],
      look3D: look,
    },
    read: async (path) => (await fetch(path)).blob(),
  })
  stage.limitPixelRatio(1)
  stage.fit(innerWidth, innerHeight)
  stage.looks?.setQuality(quality)
  const renderer = fixtureRenderer(own)
  let log = frames(takes.H1!)
  let take = takes.H1!
  let releases = 0
  let roots = 0,
    maximum = 0,
    slide = 0,
    covered = 0
  const moving = new Set<number>()
  const solver = provider(
    stage,
    (tick) => log[tick]!.wind,
    () => {},
  )
  const legacy = legacyPlayback()
  let compare = false
  const motion: SecondaryMotion = {
    id: 'cloth',
    release(figure) {
      releases++
      legacy.release(figure)
      solver.release(figure)
    },
    step(figure, bones, tick, offsets) {
      if (compare) legacy.step(figure, bones, tick, log[tick]!.wind.x, offsets)
      else solver.step(figure, bones, tick, offsets)
      if (!offsets.every(Number.isFinite) || !bones.every(Number.isFinite))
        throw Error('Non-finite pose at tick ' + tick)
      if (compare) return
      for (const [i, node] of figure.springs.entries()) {
        const distance = Math.hypot(offsets[3 * i]!, offsets[3 * i + 1]!, offsets[3 * i + 2]!)
        maximum = Math.max(maximum, distance)
        if (node.region === 'hair' && distance > 0.001) moving.add(figure.owner)
        if (node.normal) {
          roots++
          slide = Math.max(slide, distance)
        }
        if (node.cap === 0) {
          covered++
          if (distance) throw Error('Covered particle moved')
        }
      }
    },
  }
  let index = 0
  const game: Game<number> = {
    traits: [rig, pose, clips],
    init: () => 0,
    update: (state) => state,
    draw({ world }) {
      const { x, z } = log[index]!
      const [dx, y, dz] = cameras[take.camera]
      const distance = Math.max(1, innerHeight / innerWidth)
      clear3D(renderer, '#52677e')
      light(renderer, { ambient: 0.52, sunDirection3D: { x: -0.55, y: 0.72, z: 0.8 } })
      camera(renderer, {
        position3D: { x: x + dx * distance, y, z: z + dz * distance },
        target3D: { x, y, z },
        near: 0.1,
        far: 12,
      })
      for (const actor of world.query(rig, pose)) {
        const id = actor.get(rig)!.figure
        drawFigure(renderer, id, actor.get(pose)!, { owner: 2 + take.cast.indexOf(id), flexion: true })
      }
    },
  }
  const state = newState(game, { players: 1, seed }, own)
  const { world } = state
  function frame(tick: number) {
    index = tick
    const input = log[index]!
    setMotion(input.motion, own)
    if (input.remove) {
      for (const actor of world.query(rig)) actor.destroy()
    } else {
      if (!world.queryFirst(rig)) for (const id of take.cast) spawnFigure(world, id)
      for (const actor of world.query(rig, pose, clips)) {
        const side = take.cast.indexOf(actor.get(rig)!.figure) - (take.cast.length - 1) / 2
        placeFigure(actor, {
          position3D: { x: input.x + side * 0.88, y: 0, z: input.z },
          rotation3D: rotation(input.yaw),
        })
        const layers = actor.get(clips)!.layers
        const clip = input.speed === 6 ? 'run' : 'walk'
        if (!input.speed) layers.length = 0
        else {
          if (layers[0]?.clip !== clip) playClip3D(world, actor, clip)
          layers[0]!.ticks = index - 1
        }
      }
      stepFigures(world, () => [
        (local, skeleton) => {
          if (!input.neck) return
          const at = skeleton.joints.findIndex((joint) => joint.name === 'neck') * 4
          if (at < 0) throw Error('Missing neck')
          const q = local.rotations
          const next = multiplyQuaternions(
            { x: q[at]!, y: q[at + 1]!, z: q[at + 2]!, w: q[at + 3]! },
            rotation(input.neck),
          )
          q.splice(at, 4, next.x, next.y, next.z, next.w)
        },
      ])
    }
    solver.prepare([], true)
    beginDeformation(engine, renderer, index)
    stage.draw(game, state)
    return {
      listeners: listeners(),
      bytes: stage.gpuBytes3D(),
      releases,
      roots,
      slide,
      maximum,
      covered,
      moving: moving.size,
    }
  }
  return {
    start(id: string, previous = false) {
      compare = previous
      legacy.clear()
      take = takes[id]!
      log = frames(take)
      for (const actor of world.query(rig)) actor.destroy()
      setSecondaryMotion(engine, null)
      solver.reset()
      setSecondaryMotion(engine, motion)
      releases = roots = slide = maximum = covered = 0
      moving.clear()
    },
    frame,
    close: () => stage.release(),
  }
}
let session: Awaited<ReturnType<typeof open>>
const journey = {
  async open(...options: Parameters<typeof open>) {
    session = await open(...options)
  },
  start: (id: string, previous = false) => session.start(id, previous),
  frame: (tick: number) => session.frame(tick),
  close: () => session.close(),
}
if (typeof window !== 'undefined') {
  listeners = trackListeners()
  Object.assign(window, { journey })
}
export type Journey = typeof journey
