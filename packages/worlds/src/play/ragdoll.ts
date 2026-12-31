import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import { ragdollBones, readRagdoll3D, startRagdoll3D, stopRagdoll3D } from '@automataframework/physics'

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
