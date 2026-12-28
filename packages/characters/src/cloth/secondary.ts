import { scale3D, add3D, clamp, length3D, secondsFromTicks, subtract3D } from '@automataframework/core'
import { applyFlexion, type BoneRows, type FigureCloth } from '@automataframework/3d'
import { type Particle3D } from './particle.ts'

/** Describes a node affected by secondary motion. */
export type SecondaryNode = FigureCloth['particles'][number]
type Spring = Extract<SecondaryNode, { kind: 'spring' }>
const seconds = secondsFromTicks(1)
const stiffness = { hair: 260, soft: 480, hem: 180 }

function target(rows: BoneRows, { position: [x, y, z], joints, weights }: Spring) {
  const result = { x: 0, y: 0, z: 0 }
  const row = (i: number) => rows[i]! * x + rows[i + 1]! * y + rows[i + 2]! * z + rows[i + 3]!
  for (let slot = 0; slot < 4; slot++) {
    const weight = weights[slot]!
    if (!weight) continue
    const start = joints[slot]! * 12
    result.x += weight * row(start)
    result.y += weight * row(start + 4)
    result.z += weight * row(start + 8)
  }
  return result
}

/** Creates a cloth simulation from particles and their rig. */
export function simulateCloth({ particles, order, rig }: Pick<FigureCloth, 'particles' | 'order' | 'rig'>) {
  if (particles.length > 128) throw RangeError('A figure can have at most 128 secondary nodes.')
  const offsets = new Float32Array(128 * 4)
  const parents = order.map((index) => order.indexOf(rig.joints[index]!.parent))
  const points: Particle3D[] = []
  let crown = -Infinity
  for (const node of particles)
    if (node.kind === 'spring' && node.region === 'hair' && node.pinned && node.position[1] > crown)
      crown = node.position[1]
  let last = NaN
  function advance(rows: BoneRows, wind: number, restart: boolean) {
    particles.forEach((node, index) => {
      const at = index * 4
      if (node.kind === 'flexion') return applyFlexion(node, parents[node.joint]!, rows, offsets, index)
      const rest = target(rows, node)
      if (restart || node.pinned) {
        points[index] = { position: rest, previous: rest, pinned: node.pinned }
        offsets.fill(0, at, at + 3)
        return
      }
      const point = points[index]!
      const parent = node.parent * 4
      const lag = { x: offsets[parent] ?? 0, y: offsets[parent + 1] ?? 0, z: offsets[parent + 2] ?? 0 }
      const goal = add3D(rest, scale3D(lag, 0.45))
      const force = scale3D(subtract3D(goal, point.position), stiffness[node.region])
      force.x += wind * (node.region === 'soft' ? 0.25 : 1)
      const velocity = scale3D(subtract3D(point.position, point.previous), node.region === 'hem' ? 0.86 : 0.81)
      point.previous = point.position
      const next = add3D(add3D(point.position, velocity), scale3D(force, seconds * seconds))
      const limit = node.region === 'hair' ? clamp(0.55 * (crown - node.position[1]) ** 2, 0, 0.05) : 0.005
      const delta = subtract3D(next, rest)
      const distance = length3D(delta)
      // Match the spring slope halfway to the limit, then approach the cap asymptotically.
      const ratio = distance > limit / 2 ? limit / distance : 2
      const offset = scale3D(delta, ratio * (1 - ratio / 4))
      point.position = add3D(rest, offset)
      offsets.set([offset.x, offset.y, offset.z], at)
    })
  }
  function step(rows: BoneRows, tick: number, wind = 0) {
    const elapsed = tick - last
    if (elapsed === 0) return offsets
    last = tick
    if (!Number.isInteger(elapsed) || elapsed < 0 || elapsed > 8) advance(rows, wind, true)
    else for (let i = 0; i < elapsed; i++) advance(rows, wind, false)
    return offsets
  }
  return {
    step,
    offsets,
    reset() {
      last = NaN
      offsets.fill(0)
    },
  }
}
