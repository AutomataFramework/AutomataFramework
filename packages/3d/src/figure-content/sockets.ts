import { closestNames, relation, trait, type Entity, type Simulation } from '@automataframework/core'
import { loaded } from './play.ts'
import { compose3D, multiply3D, type Matrix4 } from '../geometry/matrix.ts'
import { jointWorld3D, pose3D, poseFigure3D } from '../rig/pose.ts'
import { decompose3D, rig3D } from '../rig/rig.ts'
import { sprite3D } from '../scene/sprite-entity.ts'

// Saves keep relation targets by entity number. A separate trait keeps the socket on that target.
export const attachedTo3D = relation('attachTo3D', { exclusive: true })
export const heldSocket3D = trait('heldSocket3D', { socket: '' })

export function socketPose3D(simulation: Simulation, figure: Entity, socket: string): Matrix4 {
  const world = simulation.entities
  if (!world.has(figure) || !figure.has(rig3D) || !figure.has(pose3D))
    throw Error('Choose a figure in this simulation.')
  const { id, rig, sockets = [] } = loaded(world, figure.get(rig3D)!.figure)
  const point = sockets.find((entry) => entry.id === socket)
  if (!point)
    throw Error(
      `Figure "${id}" has no socket named "${socket}".` +
        closestNames(
          socket,
          sockets.map((entry) => entry.id),
        ),
    )
  const pose = figure.get(pose3D)!
  // Before the first tick the figure is at rest. A read must not advance its clips or change its save.
  let { matrices } = pose
  if (!matrices.length) {
    matrices = []
    poseFigure3D(rig, [], new Float32Array(pose.root), matrices)
  }
  const joint = jointWorld3D(rig, matrices, point.joint, new Float32Array(16))
  return multiply3D(joint, compose3D(point.position3D, point.rotation3D))
}

function placeItem3D(item: Entity, matrix: Matrix4) {
  if (!item.has(pose3D)) item.add(pose3D)
  item.get(pose3D)!.root = Array.from(matrix)
  const sprite = item.get(sprite3D)
  if (!sprite) return
  const transform = decompose3D(matrix)
  if (!transform) return
  sprite.position3D = transform.position3D
  sprite.rotation3D = transform.rotation3D
}

export function attachTo3D(simulation: Simulation, item: Entity, figure: Entity, socket: string): void {
  if (!simulation.entities.has(item) || item === figure) throw Error('Choose a separate item in this simulation.')
  const matrix = socketPose3D(simulation, figure, socket)
  item.add(attachedTo3D(figure))
  if (item.has(heldSocket3D)) item.set(heldSocket3D, { socket })
  else item.add(heldSocket3D({ socket }))
  placeItem3D(item, matrix)
}

export function detach3D(simulation: Simulation, item: Entity): void {
  if (!simulation.entities.has(item)) throw Error('Choose an item in this simulation.')
  const figure = item.targetFor(attachedTo3D)
  if (figure !== undefined) item.remove(attachedTo3D(figure))
  item.remove(heldSocket3D)
}

export function followSockets3D(simulation: Simulation) {
  for (const item of simulation.query(heldSocket3D)) {
    const figure = item.targetFor(attachedTo3D)
    if (figure === undefined) item.remove(heldSocket3D)
    else placeItem3D(item, socketPose3D(simulation, figure, item.get(heldSocket3D)!.socket))
  }
}
