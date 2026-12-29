import {
  secondsFromTicks,
  secondOrderStep,
  secondOrderValue,
  secondOrderVelocity,
  type Vector3D,
} from '@automataframework/core'
import type { BoneRows, SecondaryFigure } from '@automataframework/3d'
import { poseBodyColliders } from '../components/pose.ts'
import { curves, response } from './curves.ts'
import { constraints, type Triple } from './project.ts'

const seconds = secondsFromTicks(1)
const substeps = 4
const interval = seconds / substeps
const triple = (): Triple => [0, 0, 0]
const axes = [0, 1, 2] as const
type Spring = SecondaryFigure['springs'][number]

function skin(rows: BoneRows, spring: Spring, rest: Triple, normal?: Triple, cone?: Triple) {
  const [x, y, z] = spring.position
  rest.fill(0)
  normal?.fill(0)
  cone?.fill(0)
  for (let slot = 0; slot < 4; slot++) {
    const weight = spring.weights[slot]!
    if (!weight) continue
    for (const axis of axes) {
      const row = spring.joints[slot]! * 12 + axis * 4
      const a = rows[row]!,
        b = rows[row + 1]!,
        c = rows[row + 2]!
      rest[axis] += weight * (a * x + b * y + c * z + rows[row + 3]!)
      if (cone && spring.cardCone) {
        const [nx, ny, nz] = spring.cardCone.axis
        cone[axis] += weight * (a * nx + b * ny + c * nz)
      }
      if (normal && spring.normal) {
        const [nx, ny, nz] = spring.normal
        normal[axis] += weight * (a * nx + b * ny + c * nz)
      }
    }
  }
}

function span(point: Triple, origin: Triple) {
  const x = point[0] - origin[0],
    y = point[1] - origin[1],
    z = point[2] - origin[2]
  return Math.sqrt(x * x + y * y + z * z)
}

export function strands(figure: SecondaryFigure) {
  const size = figure.springs.length * 3
  const offset = new Float32Array(size)
  const relativeVelocity = new Float32Array(size)
  const previousTarget = new Float32Array(size)
  const previousRest = new Float64Array(size)
  const previousRestVelocity = new Float64Array(size)
  const project = constraints(offset, relativeVelocity)
  const hops: number[] = []
  for (const { parent } of figure.springs) hops.push(parent < 0 ? 0 : hops[parent]! + 1)
  const maxHops = Math.max(1, ...hops)
  const nodes = figure.springs.map((spring, index) => {
    const { parent, region, pinned } = spring
    const fixed = pinned || (parent < 0 && spring.depth === undefined)
    const depth = spring.depth ?? (fixed ? 0 : hops[index]! / maxHops)
    const settings = response(curves[region], depth)
    return {
      spring,
      at: index * 3,
      parent,
      step: secondOrderStep(settings, interval),
      drag: depth * depth * 0.006,
      cap: fixed ? 0 : Math.min(spring.cap ?? settings.cap, spring.cardCone?.travel ?? Infinity),
      length: parent < 0 ? 0 : span(spring.position, figure.springs[parent]!.position),
      cone: spring.cardCone ? triple() : undefined,
      normal: parent < 0 && spring.normal ? triple() : undefined,
      rest: triple(),
      velocity: triple(),
      destination: triple(),
    }
  })
  const anchor =
    nodes.find(({ spring }) => spring.pinned && spring.region === 'hair') ??
    nodes.find(({ spring }) => spring.pinned) ??
    nodes[0]!
  const air = triple()
  let last: number | undefined

  function advance(wind: Vector3D, surfaces: SecondaryFigure['colliders'], hair: SecondaryFigure['colliders']) {
    air[0] = wind.x - anchor.velocity[0]
    air[1] = wind.y - anchor.velocity[1]
    air[2] = wind.z - anchor.velocity[2]
    for (let pass = 0; pass < substeps; pass++) {
      for (const { spring, at, step, parent, rest, velocity, drag, cap, normal, cone, length } of nodes) {
        if (!cap) continue
        const root = nodes[parent]
        for (const axis of axes) {
          const i = at + axis
          const speed = relativeVelocity[i]! - (velocity[axis] - previousRestVelocity[i]!) / substeps
          const target = (root ? offset[root.at + axis]! : 0) + air[axis] * drag
          const rate = (target - previousTarget[i]!) / interval
          const next = secondOrderValue(offset[i]!, speed, step)
          offset[i] = next
          relativeVelocity[i] = secondOrderVelocity(next, speed, target, rate, step)
          previousTarget[i] = target
        }
        if (normal) project.tangent(at, normal)
        if (root) project.span(at, rest, root.at, root.rest, length)
        project.limit(at, rest, spring.region === 'hair' ? hair : surfaces, cap, normal, cone, spring.cardCone?.sine)
      }
    }
  }
  return {
    count: new Set(
      nodes
        .filter((node) => node.cap)
        .map((node) => {
          while (node.parent >= 0) node = nodes[node.parent]!
          return node
        }),
    ).size,
    step(
      bones: BoneRows,
      tick: number,
      output: Float32Array,
      wind: (tick: number) => Vector3D,
      quiet: boolean,
      objects: SecondaryFigure['colliders'],
    ) {
      const initial = last === undefined
      const elapsed = tick - (last ?? NaN)
      last = tick
      const body = poseBodyColliders(figure, bones)
      const surfaces = objects.concat(
        figure.colliders.filter((surface) => !surface.hairOnly),
        body,
      )
      const hair = objects.concat(
        figure.colliders,
        body.map((surface) => Object.assign({ hairOnly: true }, surface)),
      )
      let reset = quiet || !Number.isFinite(elapsed) || Math.floor(elapsed) !== elapsed || elapsed < 0 || elapsed > 8
      for (const node of nodes) {
        skin(bones, node.spring, node.destination, node.normal, node.cone)
        let squared = 0
        for (const axis of axes) {
          const delta = node.destination[axis] - previousRest[node.at + axis]!
          squared += delta * delta
        }
        if (squared > 1.5 * 1.5) reset = true
      }
      if (reset) {
        offset.fill(0)
        relativeVelocity.fill(0)
        previousTarget.fill(0)
        previousRestVelocity.fill(0)
        for (const { spring, at, destination, normal, cap } of nodes) {
          previousRest.set(destination, at)
          if (initial && !quiet && cap)
            project.limit(at, destination, spring.region === 'hair' ? hair : surfaces, cap, normal)
        }
      } else {
        for (let remaining = elapsed; remaining > 0; remaining--) {
          // A skipped draw gives us only the two endpoint poses.
          for (const { at, rest, velocity, destination } of nodes) {
            for (const axis of axes) {
              const start = previousRest[at + axis]!
              rest[axis] = start + (destination[axis] - start) / remaining
              velocity[axis] = (rest[axis] - start) / seconds
            }
          }
          advance(wind(tick - remaining + 1), surfaces, hair)
          for (const { at, rest, velocity } of nodes) {
            previousRest.set(rest, at)
            previousRestVelocity.set(velocity, at)
          }
        }
      }
      output.set(offset)
    },
  }
}
