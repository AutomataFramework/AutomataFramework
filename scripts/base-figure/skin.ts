import { binding, restPose, skinPose } from '../../packages/3d/src/check-poses/skin.ts'
import { readSkin, type Model, type Rig } from '../../packages/3d/src/scene.ts'

export function posedMeshes(model: Model, rig: Rig) {
  const skin = readSkin(model, 'base figure')
  if (!skin.ok) throw Error(skin.problems[0]!.message)
  const order = binding(model, rig)
  const rest = restPose(rig)
  const root = rig.joints.findIndex((joint) => joint.parent < 0)
  return model.meshes.map(({ positions }, index) => {
    const source = { positions: Float64Array.from(positions) }
    const target = { positions: new Float64Array(positions.length) }
    const pose = skinPose(rest, order, skin.value.primitives[index], source, target)
    return (matrices: number[]) => {
      pose(root, matrices)
      return target.positions
    }
  })
}
