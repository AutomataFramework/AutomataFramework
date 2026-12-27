import type { Model, Rig, Skin } from '@automataframework/3d/scene'

import { sourceHook } from '../source-3d.ts'
const hook = await sourceHook()
export const scene = await import('@automataframework/3d/scene')
export const pictures = await import('@automataframework/world-builder')
export const { bakeProblems } = await import('@automataframework/3d/bake')
hook?.deregister()

export function restHeight(model: Model, skin: Skin, rig: Rig) {
  // Pruning changes joint order. The original skin owns the bind matrices and weight slots.
  const slots = new Map(skin.joints.map((joint, index) => [joint.name, index]))
  const offsets = new Map<number, number>()
  const joints = rig.joints.map((joint, index) => {
    const slot = slots.get(joint.name)!
    offsets.set(slot, index * 16)
    return { ...joint, inverseBind: skin.joints[slot]!.inverseBind }
  })
  const matrices: number[] = []
  scene.poseFigure({ joints }, [], scene.compose({ x: 0, y: 0, z: 0 }), matrices)
  let low = Infinity,
    high = -Infinity
  for (const [index, { positions }] of model.meshes.entries()) {
    const part = skin.primitives[index]!
    for (let start = 0; start < positions.length; start += 3) {
      let y = 0
      const first = (start / 3) * 4
      for (let slot = first; slot < first + 4; slot++) {
        const weight = part.weights[slot]!
        if (!weight) continue
        const offset = offsets.get(part.joints[slot]!)!
        y +=
          weight *
          (matrices[offset + 1]! * positions[start]! +
            matrices[offset + 5]! * positions[start + 1]! +
            matrices[offset + 9]! * positions[start + 2]! +
            matrices[offset + 13]!)
      }
      low = Math.min(low, y)
      high = Math.max(high, y)
    }
  }
  return high - low
}
