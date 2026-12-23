import {
  multiplyQuaternions3D,
  arcCosine,
  type Spring,
  cross3D,
  dot3D,
  clamp,
  cosine,
  length3D,
  normalize3D,
  sine,
  subtract3D,
  type Vector3D,
  type WorldQuery3D,
} from '@automataframework/core'
import { decompose3D } from '../rig/rig.ts'
import { twoBone3D } from '../geometry/two-bone.ts'
import type { LocalPose3D } from '../rig/pose.ts'
import {
  vector,
  type Frame,
  type Chain,
  type PoseIntent3D,
  type PoseSolverState3D,
  type PoseSolverSettings3D,
  type Plant3D,
} from './pose-intent.ts'

function tilt(normal: Vector3D) {
  const axis = normalize3D({ x: normal.z, y: 0, z: -normal.x })
  const half = clamp(arcCosine(clamp(normal.y, -1, 1)), 0, 0.5235987755982988) / 2
  return { x: axis.x * sine(half), y: 0, z: axis.z * sine(half), w: cosine(half) }
}
export function plantFeet(
  frame: Frame,
  legs: Chain[],
  hips: number | undefined,
  local: LocalPose3D,
  intent: PoseIntent3D,
  state: PoseSolverState3D,
  query: WorldQuery3D,
  settings: PoseSolverSettings3D,
  ease: (spring: Spring, on: boolean) => number,
) {
  const root = frame.world(-1)
  const position = vector(root)
  const travel = subtract3D(position, state.previous3D ?? position)
  state.previous3D = position
  const walking = intent.stance === 'walk'
  if (walking) {
    const strideLength = settings.strideLength ?? 1
    if (strideLength > 0) state.phase += length3D(travel) / strideLength
    state.phase -= Math.floor(state.phase)
  }
  const forward = normalize3D(vector(root, 8))
  const stride = walking ? sine(state.phase * 6.283185307179586) : 0
  const plants: Record<number, Plant3D> = (state.plants ??= {})
  const feet: Record<number, Spring> = (state.feet ??= {})
  let drop = 0
  for (const [index, [upper, lower, foot]] of legs.entries()) {
    const start = vector(frame.world(upper)),
      knee = vector(frame.world(lower)),
      end = vector(frame.world(foot))
    const swing = index === 0 ? stride : -stride
    const x = end.x + forward.x * swing * 0.18,
      z = end.z + forward.z * swing * 0.18
    const height = hips === undefined ? start.y : vector(frame.world(hips)).y
    const length = length3D(subtract3D(start, knee)) + length3D(subtract3D(knee, end))
    const hit = query.ground({ x, y: height, z }, height - start.y + length + (settings.hipDropMost ?? 0.25))
    const weight = ease((feet[foot] ??= { value: 0, velocity: 0 }), !!hit)
    if (hit) {
      const target3D = { x, y: hit.position3D.y + (settings.ankleHeight ?? 0) + clamp(swing, 0, 1) * 0.1, z }
      plants[foot] = { target3D, normal3D: { ...hit.normal3D } }
    }
    const plant = plants[foot]
    if (!plant) continue
    const { target3D } = plant
    const offset = subtract3D(start, target3D)
    const squared = length * length - offset.x * offset.x - offset.z * offset.z
    const shortfall = offset.y - Math.sqrt(squared > 0 ? squared : 0)
    const amount = clamp(shortfall, 0, settings.hipDropMost ?? 0.25) * weight
    if (amount > drop) drop = amount
  }

  if (hips !== undefined && drop > 0) {
    // Express a world-down displacement in the hips' parent coordinates.
    const parent = frame.world(frame.parent(hips))
    const x = vector(parent, 0),
      y = vector(parent, 4),
      z = vector(parent, 8)
    const determinant = dot3D(x, cross3D(y, z))
    if (determinant)
      for (const [axis, row] of [cross3D(y, z), cross3D(z, x), cross3D(x, y)].entries()) {
        const offset = hips * 3 + axis
        local.positions[offset] = local.positions[offset]! - (drop * row.y) / determinant
      }
  }
  for (const chain of legs) {
    const [upper, lower, foot] = chain
    const hit = plants[foot]
    if (!hit) continue
    const weight = feet[foot]!.value
    const change = twoBone3D(
      vector(frame.world(upper)),
      vector(frame.world(lower)),
      vector(frame.world(foot)),
      hit.target3D,
      forward,
    )
    frame.bones(chain, change, weight)
    frame.turn(foot, multiplyQuaternions3D(tilt(hit.normal3D), decompose3D(root)!.rotation3D), weight)
  }
}
