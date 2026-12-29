import { trait, ticksPerSecond, sine, cosine, clamp } from '@automataframework/core'
import { compose, multiply, type Matrix4 } from '../geometry/matrix.ts'
import { applyTrack3D, type Clip3D } from './clips.ts'
import type { PoseIntent, PoseSolverState } from './pose-state.ts'
import type { Rig } from './rig.ts'

/** Controls the timing, weight and joint mask of a playing clip. */
export type ClipLayer = {
  clip: string
  ticks: number
  speed: number
  weight: number
  loop: boolean
  mask?: string
  joints?: readonly string[]
  samples?: ClipLayer[]
  previous?: ClipLayer
  blend?: number
  remaining?: number
  markerTick?: number
  managed?: boolean
}
/** Stores joint transforms relative to their parents. */
export type LocalPose = { positions: number[]; rotations: number[]; scales: number[] }
/** Modifies a rig's local pose during animation. */
export type PoseLayer = (local: LocalPose, rig: Rig, root: Matrix4) => void
type FigurePose = {
  root: number[]
  matrices: number[]
  solver?: PoseSolverState
  intent?: Pick<PoseIntent, 'reach' | 'lookAt3D'>
}
/** Store the root transform and joint matrices of a posed figure.
 * @param params - Initial pose fields when constructing the trait.
 * @example `simulation.query(pose)`
 */
export const pose = trait('pose3D', (): FigurePose => ({
  root: Array.from(compose({ x: 0, y: 0, z: 0 })),
  matrices: [],
}))
/**
 * Adds animation clip layers to an entity.
 * @param params - Initial field overrides for this trait.
 * @example `actor.get(clips)?.layers`
 */
export const clips = trait('clips3D', () => ({ layers: [] as ClipLayer[] }))

function under(rig: Rig, joint: number, mask: string) {
  for (let index = joint; index >= 0; index = rig.joints[index]!.parent)
    if (rig.joints[index]!.name === mask) return true
  return false
}

/**
 * Creates a pose layer from playing clips.
 * @param available - Clips available by name.
 * @param playing - Playback state to sample.
 */
export function clipLayer(available: ReadonlyMap<string, Clip3D>, playing: readonly ClipLayer[]): PoseLayer {
  return (local, rig, root) => {
    const channels = { position3D: local.positions, rotation3D: local.rotations, scale3D: local.scales }
    for (const layer of playing) {
      if (layer.previous) clipLayer(available, [layer.previous])(local, rig, root)
      if (layer.samples) {
        // clip layers lerp onto the preceding pose. Convert absolute shares to successive lerps.
        let total = 1 - layer.weight
        for (const sample of layer.samples) {
          if (!sample.weight) continue
          const share = sample.weight * layer.weight
          total += share
          if (share) clipLayer(available, [{ ...sample, weight: share / total }])(local, rig, root)
        }
        continue
      }
      const clip = available.get(layer.clip)
      if (!clip || !layer.weight) continue
      let seconds = (layer.managed ? layer.ticks : layer.ticks * layer.speed) / ticksPerSecond
      if (layer.loop && clip.seconds > 0) seconds -= Math.floor(seconds / clip.seconds) * clip.seconds
      for (const track of clip.tracks) {
        if (layer.joints && !layer.joints.includes(rig.joints[track.joint]!.name)) continue
        if (layer.mask !== undefined && !under(rig, track.joint, layer.mask)) continue
        applyTrack3D(track, seconds, layer.weight, channels[track.path])
      }
    }
  }
}

function vector(values: number[], offset: number) {
  return { x: values[offset]!, y: values[offset + 1]!, z: values[offset + 2]! }
}

/**
 * Applies pose layers and computes joint transforms.
 * @param rig - Skeleton to pose.
 * @param layers - Pose operations in order.
 * @param root - Figure root transform.
 * @param into - Destination for joint transforms.
 */
export function poseFigure(rig: Rig, layers: readonly PoseLayer[], root: Matrix4, into: number[]) {
  const local: LocalPose = { positions: [], rotations: [], scales: [] }
  for (const { position3D, rotation3D, scale3D } of rig.joints) {
    local.positions.push(position3D.x, position3D.y, position3D.z)
    local.rotations.push(rotation3D.x, rotation3D.y, rotation3D.z, rotation3D.w)
    local.scales.push(scale3D.x, scale3D.y, scale3D.z)
  }
  for (const layer of layers) layer(local, rig, root)
  writePose(rig, local, root, into)
}

export function writePose(rig: Rig, local: LocalPose, root: Matrix4, into: number[]) {
  const worlds: Matrix4[] = []
  const matrix = new Float32Array(16)
  into.length = 0
  for (const [index, joint] of rig.joints.entries()) {
    compose(
      vector(local.positions, index * 3),
      { ...vector(local.rotations, index * 4), w: local.rotations[index * 4 + 3]! },
      vector(local.scales, index * 3),
      matrix,
    )
    const world = multiply(worlds[joint.parent] ?? root, matrix)
    worlds.push(world)
    into.push(...multiply(world, joint.inverseBind, matrix))
  }
}

/**
 * Computes the world transform of a joint.
 * @param rig - Skeleton defining the joints.
 * @param matrices - Posed joint transforms.
 * @param joint - Joint to locate.
 * @param into - Destination matrix.
 */
export function jointWorld(rig: Rig, matrices: readonly number[], joint: string, into: Matrix4): Matrix4 {
  const index = rig.joints.findIndex((entry) => entry.name === joint)
  if (index < 0) throw new Error('Unknown rig joint ' + joint)
  if (matrices.length < (index + 1) * 16) throw new Error('The pose has no complete matrix for ' + joint + '.')
  into.set(matrices.slice(index * 16, index * 16 + 16))
  return multiply(into, rig.joints[index]!.bind, into)
}

/** Create a pose layer that swings arms and legs as a figure walks.
 * @param cycles - Number of strides travelled, including the fraction of the current stride.
 * @example `strideLayer(walked / strideLength)`
 */
export function strideLayer(cycles: number): PoseLayer {
  return ({ rotations }, { joints }) => {
    const phase = cycles * 6.283185307179586
    for (const [index, joint] of joints.entries()) {
      const side = joint.name.endsWith('Left') ? 1 : -1
      const swing = side * sine(phase)
      const knee = 0.5 * clamp(side * cosine(phase))
      const angles: Record<string, number> = { upperLeg: -0.44 * swing, lowerLeg: knee, upperArm: 0.28 * swing }
      const angle = angles[joint.name.replace(/(Left|Right)$/, '')]
      if (!angle) continue
      const { x, y, z, w } = joint.rotation3D
      const a = sine(angle / 2),
        b = cosine(angle / 2)
      rotations.splice(index * 4, 4, x * b + w * a, y * b - z * a, z * b + y * a, w * b - x * a)
    }
  }
}
