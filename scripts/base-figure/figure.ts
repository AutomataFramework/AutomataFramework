import type { Model3D, Rig3D, Skin3D } from '@automataframework/3d/scene'

// Bun reads the workspace aliases directly. Plain Node needs them before the first package build.
const hook = process.versions.bun
  ? undefined
  : (await import('node:module')).registerHooks({
      resolve(name, context, next) {
        if (name === '@automataframework/3d/scene' || name === '@automataframework/3d/bake')
          return next(new URL('../../packages/3d/src/' + name.split('/').at(-1) + '.ts', import.meta.url).href, context)
        if (name === '@automataframework/core' || name === '@automataframework/build-3d')
          return next(new URL('../../packages/' + name.split('/')[1] + '/src/index.ts', import.meta.url).href, context)
        return next(name, context)
      },
    })
export const scene = await import('@automataframework/3d/scene')
export const pictures = await import('@automataframework/build-3d')
export const { bakeProblems3D } = await import('@automataframework/3d/bake')
hook?.deregister()

export function restHeight(model: Model3D, skin: Skin3D, rig: Rig3D) {
  // Pruning changes joint order. The original skin owns the bind matrices and weight slots.
  const slots = new Map(skin.joints.map((joint, index) => [joint.name, index]))
  const offsets = new Map<number, number>()
  const joints = rig.joints.map((joint, index) => {
    const slot = slots.get(joint.name)!
    offsets.set(slot, index * 16)
    return { ...joint, inverseBind: skin.joints[slot]!.inverseBind }
  })
  const matrices: number[] = []
  scene.poseFigure3D({ joints }, [], scene.compose3D({ x: 0, y: 0, z: 0 }), matrices)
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
