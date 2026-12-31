import type { SkinModel } from '../models/skins.ts'
import type { BoneNames } from './names.ts'

export function measureView({ source, accessor }: SkinModel, names: BoneNames, marker?: number) {
  let collarHeight = -Infinity
  const headPoints: number[] = []
  let low = Infinity
  let high = -Infinity
  let bottom = Infinity
  let top = -Infinity
  let front = -Infinity
  let nose = 0
  for (const node of source.nodes) {
    if (node.mesh === undefined || node.skin === undefined) continue
    const skin = source.skins[node.skin]
    const mesh = source.meshes[node.mesh]
    if (!skin || !mesh) continue
    const head = skin.joints.findIndex((slot) => names(String(source.nodes[slot]!.name)) === 'head')
    for (const { attributes } of mesh.primitives) {
      const { POSITION, JOINTS_0, _REGION } = attributes
      if (POSITION === undefined || source.accessors[POSITION]?.type !== 'VEC3') continue
      if (_REGION === undefined && (head < 0 || JOINTS_0 === undefined)) continue
      const positions = accessor(POSITION)
      const regions = _REGION === undefined ? undefined : accessor(_REGION)
      const joints = JOINTS_0 === undefined ? undefined : accessor(JOINTS_0)
      for (let index = 0; index < positions.length / 3; index++) {
        const y = positions[index * 3 + 1]!
        if (regions?.[index] === 8) {
          if (y < low) low = y
          if (y > high) high = y
        }
        const x = positions[index * 3]!
        const region = regions?.[index] ?? 0
        const onHead = joints?.[index * 4] === head
        if (onHead || region === 5) headPoints.push(x, y, positions[index * 3 + 2]!)
        else if (region >= 17 && (x < 0 ? -x : x) <= 0.08 && y > collarHeight) collarHeight = y
        if (!onHead) continue
        if (y < bottom) bottom = y
        if (y > top) top = y
        const z = positions[index * 3 + 2]!
        if (z > front) {
          front = z
          nose = y
        }
      }
    }
  }
  // Untagged meshes place the eye one fifth of the way from nose to crown.
  const landmark = bottom < nose && nose < top ? nose + (top - nose) / 5 : undefined
  const eyeHeight = marker ?? (low <= high ? (low + high) / 2 : landmark)
  let radiusSquared = 0
  if (eyeHeight !== undefined) {
    for (let index = 0; index < headPoints.length; index += 3) {
      const x = headPoints[index]!
      const y = headPoints[index + 1]! - eyeHeight
      const z = headPoints[index + 2]!
      const squared = x * x + y * y + z * z
      if (squared > radiusSquared) radiusSquared = squared
    }
  }
  return {
    ...(eyeHeight !== undefined && { eyeHeight }),
    ...(Number.isFinite(collarHeight) && { collarHeight }),
    ...(radiusSquared && { headRadius: Math.sqrt(radiusSquared) }),
  }
}
