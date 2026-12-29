import {
  add3D,
  scale3D,
  normalize3D,
  cross,
  cosine,
  sine,
  length3D,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import type { shapeFace } from '../body/face.ts'
import { posed } from './support.ts'

type BodyMesh = ReturnType<typeof shapeFace>
export type Mesh = Pick<BodyMesh, 'positions' | 'joints' | 'weights' | 'normals' | 'indices'>
export const point = (values: Float32Array, vertex: number) => ({
  x: values[vertex * 3]!,
  y: values[vertex * 3 + 1]!,
  z: values[vertex * 3 + 2]!,
})
const coarse = [0.0625, 0.125, 0.25, 0.5, 0.75, 1, 0.375, 0.625, 0.875, 0.03125]
const fine = [...coarse, 0.02, 0.05, 0.09, 0.15, 0.18, 0.21]

export const unitSphere = Array.from({ length: 48 }, (_, j) => {
  const y = (j + 0.5) / 24 - 1,
    turn = j * 2.399963229728653,
    r = Math.sqrt(1 - y * y)
  return { x: r * cosine(turn), y, z: r * sine(turn) }
})
export type Obstacle = {
  transform: number[]
  scratch?: Vector3D
  joint: number
  inside: (world: Vector3D) => boolean
  moved: boolean[]
  box: (point: Vector3D) => boolean
}
type Skin = Pick<Mesh, 'joints' | 'weights'>
function moves(mesh: Skin, i: number, obstacle: Obstacle) {
  for (let k = i * 4; k < i * 4 + 4; k++) if (mesh.weights[k] && obstacle.moved[mesh.joints[k]!]) return true
  return false
}
function blocked(obstacle: Obstacle, mesh: Skin, i: number, position: Vector3D) {
  return obstacle.inside(posed(position, mesh, i, obstacle.transform, obstacle.scratch))
}
export function clearVertex(order: Obstacle[], mesh: Skin, i: number, p: Vector3D, reorder = false) {
  for (let j = 0; j < order.length; j++) {
    const obstacle = order[j]!
    if (!obstacle.box(p) && !moves(mesh, i, obstacle)) continue
    if (!blocked(obstacle, mesh, i, p)) continue
    if (reorder && j) {
      order.copyWithin(1, 0, j)
      order[0] = obstacle
    }
    return false
  }
  return true
}
export function vertexSolver(body: BodyMesh, mesh: Mesh, poses: Obstacle[], pad = 0.0015) {
  const { positions, normals } = mesh
  const original = mesh.joints.slice()
  const shares = mesh.weights.slice()
  // A raised arm may touch a hat, but it must not carry the brim through the hair.
  const onHead = shares.every((weight, slot) => !weight || body.rig.joints[original[slot]!]!.name === 'head')
  // Adjacent vertices often hit the same pair of poses. Keep the most
  // recent blockers at the front without reordering the shared grids.
  const order = poses.slice()
  const shifted = { x: 0, y: 0, z: 0 }
  function settle(i: number, retry = false) {
    const start = point(positions, i)
    const clear = (p: Vector3D) => clearVertex(order, mesh, i, p, true)
    if (clear(start)) return false
    const normal = point(normals, i)
    const offset = (direction: Vector3D, t: number) => {
      shifted.x = Math.fround(start.x + direction.x * t)
      shifted.y = Math.fround(start.y + direction.y * t)
      shifted.z = Math.fround(start.z + direction.z * t)
      return shifted
    }
    let best = Infinity,
      axis = normal
    function search(direction: Vector3D, step: number) {
      for (let t = step; t < best && t < 0.14; t += step) {
        if (!clear(offset(direction, t))) continue
        // Bisect against the limiting pose first. Check the candidate against
        // every pose before accepting it, since a second limb may be closer.
        const limit = order[0]!
        function refine(all: boolean) {
          let low = t - step,
            high = t
          for (let j = 0; j < 7; j++) {
            const mid = (low + high) / 2
            const candidate = offset(direction, mid)
            if (all ? clear(candidate) : !blocked(limit, mesh, i, candidate)) high = mid
            else low = mid
          }
          return high
        }
        const near = refine(false)
        best = near === t || clear(offset(direction, near)) ? near : refine(true)
        axis = direction
        return
      }
    }
    // Refine the first free distance along the normal before considering
    // the outward hemisphere. The golden angle avoids preferred world axes.
    search(normal, 0.003)
    if (best > 0.01) {
      const pole = length3D(normal) > 0 ? normal : { x: 0, y: 1, z: 0 }
      const u = normalize3D(cross(pole, Math.abs(pole.y) < 0.8 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 }))
      const v = cross(pole, u)
      for (let j = 1; j <= 36; j++) {
        const along = 1 - j / 36
        const turn = j * 2.399963229728653
        const tangent = add3D(scale3D(u, cosine(turn)), scale3D(v, sine(turn)))
        search(add3D(scale3D(pole, along), scale3D(tangent, Math.sqrt(1 - along * along))), 0.005)
      }
    }
    // At a hinge, following one of the existing bones more closely can
    // avoid moving the garment several centimetres in the bind pose.
    if (!onHead && best > 0.015) {
      const prior = shares.slice(4 * i, 4 * i + 4)
      const bones = original.slice(4 * i, 4 * i + 4)
      let chosen = mesh.weights.slice(4 * i, 4 * i + 4),
        binding = mesh.joints.slice(4 * i, 4 * i + 4)
      const slots = [0, 1, 2, 3].filter((slot) => prior[slot])
      const candidates = slots.map((slot) => bones[slot]!)
      const parent = body.rig.joints[bones[0]!]!.parent
      const add = (joint: number) => {
        if (joint >= 0 && !candidates.includes(joint)) candidates.push(joint)
      }
      add(parent)
      for (const obstacle of poses) {
        if (obstacle.joint >= 0 && blocked(obstacle, mesh, i, start)) {
          add(obstacle.joint)
        }
      }
      const crowded = retry && best > 0.019
      const added = candidates.filter((joint) => !slots.some((slot) => bones[slot] === joint) && joint !== parent)
      function tryBinding(joints: number[], weights: number[], refine: boolean) {
        for (let k = 0; k < 4; k++) {
          mesh.joints[4 * i + k] = joints[k] ?? 0
          mesh.weights[4 * i + k] = weights[k] ?? 0
        }
        const current = best
        if (clear(start)) best = 0
        else {
          search(normal, 0.004)
          if (refine) search(axis, 0.004)
          if (best > 0.016)
            for (const dir of unitSphere) {
              if (!clear(offset(dir, 0.016))) continue
              search(dir, 0.008)
              break
            }
        }
        if (current > best) {
          chosen = mesh.weights.slice(4 * i, 4 * i + 4)
          binding = mesh.joints.slice(4 * i, 4 * i + 4)
        }
      }
      // Opposite limbs can block the same point in different poses.
      if (added.length === 2) {
        const main = slots.slice(0, 2)
        const pair = main.map((k) => bones[k]!).concat(added)
        const sum = main.reduce((total, k) => total + prior[k]!, 0)
        for (const fraction of [0.03125, 0.0625, 0.09375, 0.125]) {
          const blend = main.map((k) => (prior[k]! * (1 - 2 * fraction)) / sum).concat(fraction, fraction)
          tryBinding(pair, blend, false)
        }
      }
      for (const bone of candidates) {
        const pivot = body.rig.joints[bone]!.bind
        const distance = length3D(subtract3D(start, { x: pivot[12]!, y: pivot[13]!, z: pivot[14]! }))
        const joints = bones.slice()
        const slot = slots.find((k) => bones[k] === bone) ?? prior.indexOf(Math.min(...prior))
        joints[slot] = bone
        const originalBone = slots.some((index) => bones[index] === bone)
        const limit = distance > 0.25 ? (crowded ? 0.25 : 0.125) : 0.75
        for (const fraction of crowded ? fine : coarse) {
          if (!originalBone && fraction > limit) continue
          const weights = prior.map((w, j) => w * (1 - fraction) + (j === slot ? fraction : 0))
          tryBinding(joints, weights, true)
          if (!best) break
        }
        if (!best) break
      }
      for (let k = 0; k < 4; k++) {
        mesh.weights[4 * i + k] = chosen[k]!
        mesh.joints[4 * i + k] = binding[k]!
      }
    }
    if (!Number.isFinite(best)) throw Error('Cannot clear the body at garment vertex ' + i + '.')
    const padded = offset(axis, best + pad)
    const p = best + pad <= 0.017 && clear(padded) ? padded : offset(axis, best)
    positions.set([p.x, p.y, p.z], 3 * i)
    return true
  }
  return settle
}
