import { clamp, type Entity, type Simulation } from '@automataframework/core'
import { clips, createPoseSolver, placeFigure, pose, poseSolverLayer, stepFigures } from '@automataframework/3d/scene'
import {
  bodyVelocity3D,
  capsuleFeet,
  capsuleRotation,
  movement3D,
  worldQuery3D,
  type FloatingCapsule3D,
} from '@automataframework/physics'

import { physicalLayer } from './ragdoll.ts'

const defaultWalkSpeed = movement3D({}).movement.speed

/** Tunes walk blending and the range of hip heights above the feet. */
export type CapsuleFigureOptions = {
  /** Animation layer that carries the walk. Default 1. */
  walkLayer?: number
  /** Planar speed at full weight. Defaults to the movement settings' speed. */
  walkSpeed?: number
  /** Lowest hip height when reaching. Default 0.12 metres. */
  hipLow?: number
  /** Standing hip height. Default 0.95 metres. */
  hipHigh?: number
}

/**
 * Places and steps one figure on its capsule. Set the pose's intent to reach or look at a target.
 * @param simulation - Simulation that owns the figure and body.
 * @param entity - Figure with a walk clip.
 * @param capsule - Character that drives the figure.
 * @param options - Walk layer, full speed and hip limits.
 */
export function syncCapsuleFigure(
  simulation: Simulation,
  entity: Entity,
  capsule: FloatingCapsule3D,
  options: CapsuleFigureOptions = {},
): void {
  const { walkLayer = 1, walkSpeed = defaultWalkSpeed, hipLow = 0.12, hipHigh = 0.95 } = options
  const { id } = capsule
  const position3D = capsuleFeet(simulation, capsule)
  const velocity3D = bodyVelocity3D(simulation, id)
  const { x, z } = velocity3D
  const speed = Math.sqrt(x * x + z * z)
  const walk = entity.get(clips)!.layers[walkLayer]!
  walk.weight = walkSpeed > 0 ? clamp(speed / walkSpeed) : 0
  const figure = entity.get(pose)!
  const { intent } = figure
  const rotation3D = capsuleRotation(capsule)
  const physical = physicalLayer(simulation, entity, {
    position3D: { ...position3D, y: position3D.y + hipHigh },
    rotation3D,
  })
  position3D.y += intent?.reach ? clamp(intent.reach.target3D.y - position3D.y + 0.08, hipLow, hipHigh) : hipHigh
  placeFigure(entity, { position3D, rotation3D })
  const query = worldQuery3D(simulation)
  const layer = poseSolverLayer(
    { ...intent, stance: speed > 0 ? 'walk' : 'stand', velocity3D },
    { ...query, ground: (from, reach) => query.ground(from, reach, { skip: [id] }) },
    (figure.solver ??= createPoseSolver()),
  )
  stepFigures(simulation.entities, () => [physical, layer], entity)
}
