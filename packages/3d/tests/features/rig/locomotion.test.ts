import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BufferGeometry, Float32BufferAttribute, Matrix4 } from 'three/webgpu'
import { MeshBVH } from 'three-mesh-bvh'
import {
  createEngine,
  createSimulation,
  hostOf,
  step as stepSimulation,
  cross,
  dot,
  normalize3D,
  subtract3D,
  ticksPerSecond,
} from '@automataframework/core'
import { module3D, plainLook } from '@automataframework/3d'
import { snapshotOf } from '../../../../core/src/content-set/snapshot.ts'
import { duo, movePair, route } from '../../../../examples-3d/figure/src/route.ts'
import stride from '../../../../base-figures/clips/content/stride.json' with { type: 'json' }
import { posedMeshes } from '../../../../../scripts/base-figure/skin.ts'
import { automataBase } from '../../../../base-figures/src/index.ts'
import collection from '../../../../base-figures/clips/sources/100style.json' with { type: 'json' }
import {
  bindClip,
  blendWeights,
  clips as playback,
  giveFigures,
  pose,
  project,
  projection,
  spawnFigure,
  type Figure,
  type ClipLayer,
  boneNames,
  clipLayer,
  compose,
  jointWorld,
  poseFigure,
  readClips,
  readGlb,
  readRig,
  readSkin,
  type Model,
} from '../../../src/scene.ts'
import { checked } from '../../lib/figure-fixture.ts'

function model(path: string) {
  return checked(readGlb(path, readFileSync(join(import.meta.dirname, '../../../../base-figures', path))))
}

// Partition the original triangles by their strongest joint, then refit both trees at every key.
function surface(body: Model) {
  expect(body.meshes).toHaveLength(1)
  const { positions, indices } = body.meshes[0]!
  const skin = checked(readSkin(body, 'body'))
  const { joints, weights } = skin.primitives[0]!
  const names = Array.from({ length: positions.length / 3 }, (_, index) => {
    const group = weights.slice(4 * index, 4 * index + 4)
    return skin.joints[joints[4 * index + group.indexOf(Math.max(...group))]!]!.name
  })
  const vertices = new Float32BufferAttribute(positions, 3)
  function part(region: RegExp) {
    const triangles: number[] = []
    for (let start = 0; start < indices.length; start += 3) {
      const triangle = indices.slice(start, start + 3)
      if (triangle.some((index) => region.test(names[index]!))) triangles.push(...triangle)
    }
    expect(triangles.length).toBeGreaterThan(0)
    const geometry = new BufferGeometry().setAttribute('position', vertices).setIndex(triangles)
    geometry.boundsTree = new MeshBVH(geometry)
    return geometry
  }
  const arms = part(/^(lowerarm|hand|middle|pinky|thumb|index|ring)_/)
  const trunk = part(/^(spine|pelvis|thigh|calf)/)
  const identity = new Matrix4()
  const hips = names.flatMap((name, index) => (/^(pelvis|thigh|spine_01)/.test(name) ? [3 * index] : []))
  const hands = ['l', 'r'].map((side) =>
    names.flatMap((name, index) =>
      /^(hand|middle|pinky|thumb|index|ring)_/.test(name) && name.endsWith('_' + side) ? [3 * index] : [],
    ),
  )
  for (const region of [hips, ...hands]) expect(region.length).toBeGreaterThan(0)
  function crossesBody(points: Float64Array) {
    vertices.array.set(points)
    arms.computeBoundingBox()
    arms.boundsTree!.refit()
    trunk.boundsTree!.refit()
    return (trunk.boundsTree as MeshBVH).intersectsGeometry(arms, identity)
  }
  // Perspective brings the inner hand closer to the projected pelvis.
  // Check the nearest finger against the widest part of the hip and thigh.
  function clearance(points: Float64Array, z: number, center: number) {
    const view = { left: 0, top: 0, right: 512, bottom: 288 }
    const { height, distance, slope } = duo
    const shot = {
      position3D: { x: 0, y: height + distance * slope, z: z + distance },
      target3D: { x: 0, y: height, z },
    }
    const matrix = projection(shot, [view.right, view.bottom], view)
    const screen = (i: number) => project(matrix, view, { x: points[i]!, y: points[i + 1]!, z: points[i + 2]! }).x
    let gap = Infinity,
      lateral = Infinity
    for (const [index, hand] of hands.entries()) {
      const sign = index === 0 ? 1 : -1
      let edge = -Infinity
      for (const i of hips) edge = Math.max(edge, sign * screen(i))
      for (const i of hand) {
        lateral = Math.min(lateral, sign * (points[i]! - center))
        gap = Math.min(gap, sign * screen(i) - edge)
      }
    }
    return { gap, lateral }
  }
  return { crossesBody, clearance }
}

function median(values: number[]) {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]!
}

// The clips run in place. Subtract the typical horizontal travel per tick from
// the motion of a sole vertex that stays within 25 mm of the floor on both ticks.
function stance() {
  const steps: { x: number; z: number }[] = []
  let previous: Float64Array | undefined
  function sample(points: Float64Array) {
    let low = 1
    for (let index = 4; index < points.length; index += 3) if (points[index]! < points[low]!) low = index
    const height = points[low]!
    if (previous && height < 0.025 && previous[low]! < 0.025) {
      steps.push({ x: points[low - 1]! - previous[low - 1]!, z: points[low + 1]! - previous[low + 1]! })
    }
    previous = points.slice()
    return height
  }
  function sliding() {
    const forward = median(steps.map((step) => step.z))
    const lateral = median(steps.map((step) => step.x))
    return median(steps.map((step) => Math.hypot(step.x - lateral, step.z - forward)))
  }
  return { sample, sliding, steps }
}

type Check = (matrices: number[], tick: number, z: number) => void

function sampleStride({ clips, rig }: Figure, x: number, name: string | number, check: Check) {
  const first = typeof name === 'number' ? 'walk' : name
  const { seconds, tracks } = clips.get(first)!
  const count = tracks[0]!.times.length
  const matrices: number[] = []
  const root = compose({ x, y: 0, z: 0 })
  const space = stride.blendSpaces[0]!
  const shares = typeof name === 'number' ? blendWeights(space, 1 + 0.7 * name) : undefined
  for (let tick = 0; tick < count; tick++) {
    const ticks = (tick / (count - 1)) * seconds * ticksPerSecond
    const layer: ClipLayer = { clip: first, weight: 1, ticks, speed: 1, loop: false }
    if (shares)
      layer.samples = space.points.map(({ clip, id }) => ({
        ticks,
        loop: false,
        clip,
        weight: shares[id]!,
        speed: space.sync ? clips.get(clip)!.seconds / seconds : 1,
      }))
    poseFigure(rig, [clipLayer(clips, [layer])], root, matrices)
    check(matrices, tick, 0)
  }
}

async function routePlayer(figure: Figure, x: number) {
  const files = ['idle', 'walk', 'run', 'locomotion'].map((name) =>
    JSON.parse(
      readFileSync(join(import.meta.dirname, '../../../../base-figures/clips/content', name + '.json'), 'utf8'),
    ),
  )
  const content = snapshotOf(files, Object.fromEntries(files.map((file) => [file.id, file])), 0)
  const ids = [figure.id]
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .systems({ onTick: [(simulation) => movePair(simulation, ids, 'route')] })
    .build()
  return (check: Check) => {
    using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
    giveFigures(new Map([[figure.id, figure]]), hostOf(simulation.state))
    const actor = spawnFigure(simulation.entities, figure.id, { position3D: { x, y: 0, z: 0 } })
    movePair(simulation, ids, 'route', true)
    for (let tick = 1; tick <= 8 * ticksPerSecond; tick++) {
      stepSimulation(simulation, [])
      const layer = actor.get(playback)!.layers[0]!
      if (tick === 120 || tick === 360)
        expect(layer.samples!.find((sample) => sample.clip === 'run')!.weight).toBeCloseTo(0.5)
      check(actor.get(pose)!.matrices, tick, route(tick).z)
    }
  }
}

for (const [index, { id, asset }] of automataBase.entries()) {
  test(
    id + ' keeps wrists, knees and sole contact through every stride and the walk-run blend',
    async () => {
      const body = model(asset.path)
      const rig = checked(readRig(body, id, boneNames('own')))
      const skin = posedMeshes(body, rig)[0]!
      const { crossesBody, clearance } = surface(body)
      const x = duo.sides[index]!
      const clips = new Map(
        collection.clips.map(({ id: name }) => {
          const motion = model('clips/' + id + '/' + name + '.glb')
          const raw = checked(readClips(motion, name))[0]!
          return [name, checked(bindClip(raw, rig, motion, name, boneNames('own')))]
        }),
      )
      const figure: Figure = { id, model: asset.id, rig, clips, surface: 'mesh' }
      const followRoute = await routePlayer(figure, x)
      for (const name of [...clips.keys(), 0.25, 0.5, 0.75, 'route']) {
        const contact = stance()
        let ground = Infinity
        const peaks = { l: 0, r: 0 }
        const forward = typeof name === 'number' || ['idle', 'walk', 'run', 'route'].includes(name)
        function check(matrices: number[], tick: number, z: number) {
          const label = id + ' ' + name + ' frame ' + tick
          function point(joint: string) {
            const world = jointWorld(rig, matrices, joint, new Float32Array(16))
            return { x: world[12]!, y: world[13]!, z: world[14]! }
          }
          const direction = (from: string, to: string) => normalize3D(subtract3D(point(to), point(from)))
          const across = direction('upperarm_r', 'upperarm_l')
          for (const side of ['l', 'r'] as const) {
            const elbow = 'lowerarm_' + side,
              wrist = 'hand_' + side,
              tip = 'middle_03_' + side
            const forearm = direction(elbow, wrist)
            const angle = (Math.acos(dot(forearm, direction(wrist, tip))) * 180) / Math.PI
            peaks[side] = Math.max(peaks[side], angle)
            expect(angle, label + ' wrist ' + side).toBeLessThan(45)
            const sign = side === 'l' ? 1 : -1
            for (const bone of [elbow, wrist, tip])
              expect(
                sign * dot(subtract3D(point(bone), point('spine_05')), across),
                label + ' ' + bone,
              ).toBeGreaterThan(0)
            expect(sign * (point(tip).x - point('pelvis').x), label + ' front view ' + tip).toBeGreaterThan(0)
            const thigh = 'thigh_' + side,
              knee = 'calf_' + side,
              ankle = 'foot_' + side
            const hinge = cross(direction(thigh, knee), direction(knee, ankle))
            expect(dot(hinge, across), label + ' knee ' + side).toBeGreaterThan(0)
          }
          const points = skin(matrices)
          if (forward) {
            const { gap, lateral } = clearance(points, z, point('pelvis').x)
            expect(gap, label + ' hand gap in pixels').toBeGreaterThan(1)
            expect(lateral, label + ' hand to midline in metres').toBeGreaterThan(0.2)
          }
          expect(crossesBody(points), label + ' arm contact').toBe(false)
          const lowest = contact.sample(points)
          expect(lowest, label + ' sinking').toBeGreaterThanOrEqual(0)
          ground = Math.min(ground, lowest)
        }

        if (name === 'route') followRoute(check)
        else sampleStride(figure, x, name, check)
        if (forward) {
          expect(Math.max(peaks.l, peaks.r)).toBeLessThan(21)
          expect(Math.abs(peaks.l - peaks.r)).toBeLessThan(5)
        }
        expect(ground, name + ' stance').toBeLessThan(0.02)
        expect(contact.steps.length, name + ' stance samples').toBeGreaterThan(10)
        expect(contact.sliding(), name + ' median stance drift').toBeLessThanOrEqual(0.003)
      }
    },
    30000,
  )
}
