import { transform } from '../geometry/matrix.ts'
import type { Rig } from '../rig/rig.ts'
import type { BoneSocket } from './schema.ts'
import type { SkinModel } from '../models/skins.ts'
import type { BoneNames } from '../rig/names.ts'

export function eyeMarkerHeight(rig: Rig, sockets?: readonly BoneSocket[]) {
  const socket = sockets?.find(({ id }) => id === 'eyes' || id === 'eye')
  const joint = rig.joints.find(({ name }) => name === (socket?.joint ?? 'eye_l'))
  if (joint) return socket ? transform(joint.bind, socket.position3D).y : joint.bind[13]
}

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
          low = Math.min(low, y)
          high = Math.max(high, y)
        }
        const x = positions[index * 3]!
        const region = regions?.[index] ?? 0
        const onHead = joints?.[index * 4] === head
        if (onHead || region === 5) headPoints.push(x, y, positions[index * 3 + 2]!)
        else if (region >= 17 && Math.abs(x) <= 0.08) collarHeight = Math.max(collarHeight, y)
        if (!onHead) continue
        bottom = Math.min(bottom, y)
        top = Math.max(top, y)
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
      radiusSquared = Math.max(radiusSquared, x * x + y * y + z * z)
    }
  }
  return {
    ...(eyeHeight !== undefined && { eyeHeight }),
    ...(Number.isFinite(collarHeight) && { collarHeight }),
    ...(radiusSquared && { headRadius: Math.sqrt(radiusSquared) }),
  }
}
