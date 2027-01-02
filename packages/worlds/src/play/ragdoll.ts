import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import {
  type RagdollBone3D,
  ragdollBones,
  readRagdoll3D,
  startRagdoll3D,
  stopRagdoll3D,
} from '@automataframework/physics'

const vector = (values: number[], index: number) => ({
  x: values[index]!,
  y: values[index + 1]!,
  z: values[index + 2]!,
})

function clipPose(local: scene.LocalPose, skeleton: scene.Rig, root: scene.Matrix4, rotation: core.Quaternion) {
  const poses: scene.BonePose3D[] = []
  const matrices: (typeof root)[] = []
  for (const [index, { name, parent }] of skeleton.joints.entries()) {
    const offset = vector(local.positions, index * 3)
    const turn = { ...vector(local.rotations, index * 4), w: local.rotations[index * 4 + 3]! }
    const world = matrices[parent] ?? root
    matrices.push(scene.multiply(world, scene.compose(offset, turn, vector(local.scales, index * 3))))
    poses.push({
      bone: name,
      position3D: scene.transform(world, offset),
      rotation: core.multiplyQuaternions(poses[parent]?.rotation ?? rotation, turn),
    })
  }
  return poses
}

export function physicalLayer(simulation: core.Simulation, entity: core.Entity, placement: scene.FigurePlacement) {
  return (local: scene.LocalPose, skeleton: scene.Rig) => {
    const playback = entity.get(core.animationPlayback)
    const figure = entity.get(scene.rig)!.figure
    const file = playback?.kind === 'animation3D' && simulation.content(scene.animation3D, playback.id)
    const share = (value: string | number = 1) =>
      typeof value === 'string' ? core.clamp(Number(playback!.values[value])) : value
    const joints = file
      ? file.modifiers?.flatMap((item) =>
          item.type === 'physicalBone' && share(item.weight) * share(item.blend) > 0 ? item.joints : [],
        )
      : undefined
    const current = readRagdoll3D(simulation, figure)
    if (!joints?.length) {
      if (current.length) stopRagdoll3D(simulation, figure)
      scene.setPhysicalPose3D(core.hostOf(simulation.state), figure, null)
      return
    }
    if (!current.length)
      startRagdoll3D(
        simulation,
        figure,
        ragdollBones(skeleton, [...new Set(joints)]),
        clipPose(local, skeleton, scene.compose(placement.position3D, placement.rotation3D), placement.rotation3D!),
      )
    const pose = current.length ? current : readRagdoll3D(simulation, figure)
    scene.setPhysicalPose3D(core.hostOf(simulation.state), figure, pose)
  }
}

/**
 * Starts a procedural ragdoll once and places the figure relative to its first bone each tick.
 * @param simulation - Simulation that owns the figure and physics bodies.
 * @param entity - Figure with a unique figure id.
 * @param bones - Root first, followed by the linked bodies.
 * @param pose - Initial world transforms of the bodies.
 * @param offset - Figure origin in the root body's local space.
 * @param push3D - Impulse applied only when starting the ragdoll.
 */
export function syncRagdollFigure(
  simulation: core.Simulation,
  entity: core.Entity,
  bones: readonly RagdollBone3D[],
  pose: readonly scene.BonePose3D[],
  offset: core.Vector3D,
  push3D?: core.Vector3D,
): void {
  const id = entity.get(scene.rig)!.figure
  let [root] = readRagdoll3D(simulation, id)
  if (!root) {
    startRagdoll3D(simulation, id, bones, pose, push3D)
    root = readRagdoll3D(simulation, id)[0]!
  }
  const { x, y, z } = scene.transform(scene.compose(root.position3D, root.rotation), offset)
  scene.placeFigure(entity, { position3D: { x, y, z }, rotation3D: root.rotation })
}
