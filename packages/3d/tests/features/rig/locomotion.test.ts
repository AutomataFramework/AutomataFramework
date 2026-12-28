import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BufferGeometry, Float32BufferAttribute, Matrix4 } from 'three/webgpu'
import { MeshBVH } from 'three-mesh-bvh'
import { cross, dot, normalize3D, subtract3D, ticksPerSecond } from '@automataframework/core'
import { posedMeshes } from '../../../../../scripts/base-figure/skin.ts'
import { automataBase } from '../../../../base-figures/src/index.ts'
import collection from '../../../../base-figures/clips/sources/100style.json' with { type: 'json' }
import {
  bindClip,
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
function intersections(body: Model) {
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
  return (points: Float64Array) => {
    vertices.array.set(points)
    arms.computeBoundingBox()
    arms.boundsTree!.refit()
    trunk.boundsTree!.refit()
    return (trunk.boundsTree as MeshBVH).intersectsGeometry(arms, identity)
  }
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

for (const { id, asset } of automataBase) {
  test(
    id + ' keeps wrists, knees and sole contact through every stride and the walk-run blend',
    () => {
      const body = model(asset.path)
      const rig = checked(readRig(body, id, boneNames('own')))
      const skin = posedMeshes(body, rig)[0]!
      const crossesBody = intersections(body)
      const clips = new Map(
        collection.clips.map(({ id: name }) => {
          const motion = model('clips/' + id + '/' + name + '.glb')
          const raw = checked(readClips(motion, name))[0]!
          return [name, checked(bindClip(raw, rig, motion, name, boneNames('own')))]
        }),
      )
      const matrices: number[] = []
      function point(name: string) {
        const world = jointWorld(rig, matrices, name, new Float32Array(16))
        return { x: world[12]!, y: world[13]!, z: world[14]! }
      }
      const direction = (from: string, to: string) => normalize3D(subtract3D(point(to), point(from)))
      for (const name of [...clips.keys(), 'blend']) {
        const first = name === 'blend' ? 'walk' : name
        const count = clips.get(first)!.tracks[0]!.times.length
        const contact = stance()
        let ground = Infinity
        for (let tick = 0; tick < count; tick++) {
          const label = id + ' ' + name + ' frame ' + tick
          const sample = (clip: string, weight: number) => ({
            clip,
            weight,
            loop: false,
            speed: 1,
            ticks: (tick / (count - 1)) * clips.get(clip)!.seconds * ticksPerSecond,
          })
          const layers = [sample(first, 1)]
          if (name === 'blend') layers.push(sample('run', 0.5))
          poseFigure(rig, [clipLayer(clips, layers)], compose({ x: 0, y: 0, z: 0 }), matrices)
          const across = direction('upperarm_r', 'upperarm_l')
          for (const side of ['l', 'r']) {
            const elbow = 'lowerarm_' + side,
              wrist = 'hand_' + side,
              tip = 'middle_03_' + side
            const forearm = direction(elbow, wrist)
            expect(dot(forearm, direction(wrist, tip)), label + ' wrist ' + side).toBeGreaterThan(Math.SQRT1_2)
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
          expect(crossesBody(points), label + ' arm contact').toBe(false)
          const lowest = contact.sample(points)
          expect(lowest, label + ' sinking').toBeGreaterThanOrEqual(0)
          ground = Math.min(ground, lowest)
        }
        expect(ground, name + ' stance').toBeLessThan(0.02)
        expect(contact.steps.length, name + ' stance samples').toBeGreaterThan(10)
        expect(contact.sliding(), name + ' median stance drift').toBeLessThan(0.004)
      }
    },
    30000,
  )
}
