import { transform } from '../geometry/matrix.ts'
import type { Rig } from '../rig/rig.ts'
import type { BoneSocket } from './schema.ts'

export function eyeMarkerHeight(rig: Rig, sockets?: readonly BoneSocket[]) {
  const socket = sockets?.find(({ id }) => id === 'eyes' || id === 'eye')
  const joint = rig.joints.find(({ name }) => name === (socket?.joint ?? 'eye_l'))
  if (joint) return socket ? transform(joint.bind, socket.position3D).y : joint.bind[13]
}
