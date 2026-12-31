import { closestNames, relation, trait, type Entity, type Simulation, type Vector3D } from '@automataframework/core'
import { loaded } from './play.ts'
import { compose, multiply, type Matrix4, type Quaternion } from '../geometry/matrix.ts'
import { jointWorld, pose as poseComponent, poseFigure } from '../rig/pose.ts'
import { decompose3D, rig as rigComponent } from '../rig/rig.ts'
import { sprite3D } from '../scene/sprite-entity.ts'

// Saves keep relation targets by entity number. A separate trait keeps the socket on that target.
export const attachedTo3D = relation('attachTo3D', { exclusive: true })
export const heldSocket3D = trait('heldSocket3D', { socket: '' })

/**
 * Computes the transform of a figure's attachment socket.
 * @param simulation - Simulation that owns the state.
 * @param figure - Entity carrying the rig.
 * @param socket - Name of the socket.
 */
export function socketPose(simulation: Simulation, figure: Entity, socket: string): Matrix4 {
  const world = simulation.entities
  if (!world.has(figure) || !figure.has(rigComponent) || !figure.has(poseComponent))
    throw Error('Choose a figure in this simulation.')
  return socketInPose(simulation, figure, socket, figure.get(poseComponent)!.matrices)
}

export function socketInPose(simulation: Simulation, figure: Entity, socket: string, matrices: number[]) {
  const { id, rig, sockets = [] } = loaded(simulation.entities, figure.get(rigComponent)!.figure)
  const point = sockets.find((entry) => entry.id === socket)
  if (!point)
    throw Error(
      `Figure "${id}" has no socket named "${socket}".` +
        closestNames(
          socket,
          sockets.map((entry) => entry.id),
        ),
    )
  const pose = figure.get(poseComponent)!
  // Before the first tick the figure is at rest. A read must not advance its clips or change its save.
  if (!matrices.length) {
    matrices = []
    poseFigure(rig, [], new Float32Array(pose.root), matrices)
  }
  const joint = jointWorld(rig, matrices, point.joint, new Float32Array(16))
  return multiply(joint, compose(point.position3D, point.rotation3D))
}

function placeItem3D(item: Entity, matrix: Matrix4) {
  if (!item.has(poseComponent)) item.add(poseComponent)
  item.get(poseComponent)!.root = Array.from(matrix)
  const sprite = item.get(sprite3D)
  if (!sprite) return
  const transform = decompose3D(matrix)
  if (!transform) return
  sprite.position3D = transform.position3D
  sprite.rotation3D = transform.rotation3D
}

/**
 * Attaches an item to a named figure socket.
 * @param simulation - Simulation that owns the state.
 * @param item - Entity to attach.
 * @param figure - Entity carrying the rig.
 * @param socket - Name of the attachment point.
 */
export function attachTo(simulation: Simulation, item: Entity, figure: Entity, socket: string): void {
  if (!simulation.entities.has(item) || item === figure) throw Error('Choose a separate item in this simulation.')
  const matrix = socketPose(simulation, figure, socket)
  item.add(attachedTo3D(figure))
  if (item.has(heldSocket3D)) item.set(heldSocket3D, { socket })
  else item.add(heldSocket3D({ socket }))
  placeItem3D(item, matrix)
}

/**
 * Detaches one item or releases all items held in a figure region.
 * @param simulation - Simulation that owns the state.
 * @param item - Item to detach, or the figure when a region is given.
 * @param region - Name of the region to release when detaching a group.
 */
export function detach(simulation: Simulation, item: Entity): void
/** Releases held items and captures the region's pose before observers can move the figure.
 * @param simulation - Simulation that owns the figure.
 * @param item - Figure carrying the region.
 * @param region - Name of the region to release.
 */
export function detach(
  simulation: Simulation,
  item: Entity,
  region: string,
): {
  id: string
  index: number
  radius?: number | undefined
  emitter?: string | undefined
  position3D: Vector3D
  rotation3D: Quaternion
  scale3D: Vector3D
  matrices: number[]
  sockets: { socket: string; items: Entity[] }[]
}
export function detach(simulation: Simulation, item: Entity, region?: string) {
  if (!simulation.entities.has(item)) throw Error('Choose an item in this simulation.')
  if (region !== undefined) return releaseRegion(simulation, item, region)
  dropItem(item)
}

function dropItem(item: Entity) {
  const figure = item.targetFor(attachedTo3D)
  if (figure !== undefined) item.remove(attachedTo3D(figure))
  item.remove(heldSocket3D)
}

function releaseRegion(simulation: Simulation, entity: Entity, region: string) {
  const figure = loaded(simulation.entities, entity.get(rigComponent)!.figure)
  const part = figure.regions?.find(({ id }) => id === region)
  if (!part) throw Error('Unknown region "' + region + '" on figure "' + figure.id + '".')
  const pose = entity.get(poseComponent)!
  const root = new Float32Array(pose.root)
  const matrices = pose.matrices.slice()
  if (!matrices.length) poseFigure(figure.rig, [], root, matrices)
  const first = part.sockets[0]
  const origin = decompose3D(first ? socketInPose(simulation, entity, first, matrices) : root)
  if (!origin) throw Error('A detached part needs a nonzero scale.')
  const held = simulation.plan.traits.has(heldSocket3D.traitName)
    ? [...simulation.query(heldSocket3D)].filter((item) => item.targetFor(attachedTo3D) === entity)
    : []
  const sockets = part.sockets.map((socket) => ({
    socket,
    items: held.filter((item) => item.get(heldSocket3D)!.socket === socket),
  }))
  for (const { items } of sockets) for (const item of items) dropItem(item)
  return { ...part, ...origin, matrices, sockets }
}

export function followSockets3D(simulation: Simulation) {
  for (const item of simulation.query(heldSocket3D)) {
    const figure = item.targetFor(attachedTo3D)
    if (figure === undefined) item.remove(heldSocket3D)
    else placeItem3D(item, socketPose(simulation, figure, item.get(heldSocket3D)!.socket))
  }
}
