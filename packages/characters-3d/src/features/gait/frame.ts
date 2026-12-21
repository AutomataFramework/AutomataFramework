import { cosine, sine, type Vector3D } from '@automataframework/core'
import {
  compose3D,
  multiply3D,
  transform3D,
  twoBone3D,
  type LocalPose3D,
  type Quaternion3D,
  type Rig3D,
} from '@automataframework/3d/scene'
function product(a: Quaternion3D, b: Quaternion3D) {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  }
}
const vector = (a: number[], i: number) => ({ x: a[i]!, y: a[i + 1]!, z: a[i + 2]! })
function turn(axis: keyof Vector3D, angle: number) {
  return { x: 0, y: 0, z: 0, w: cosine(angle / 2), [axis]: sine(angle / 2) }
}
export function frame3D(local: LocalPose3D, rig: Rig3D, position: Vector3D, yaw: number) {
  const rootTurn = turn('y', yaw),
    root = compose3D(position, rootTurn)
  const index = (name: string) => rig.joints.findIndex((j) => j.name === name)
  const parent = (i: number) => rig.joints[i]!.parent
  const rotation = (i: number) => ({ ...vector(local.rotations, i * 4), w: local.rotations[i * 4 + 3]! })
  function orientation(i: number): Quaternion3D {
    return i < 0 ? rootTurn : product(orientation(parent(i)), rotation(i))
  }
  function bindTurn(i: number): Quaternion3D {
    return i < 0 ? rootTurn : product(bindTurn(parent(i)), rig.joints[i]!.rotation3D)
  }
  function matrix(i: number): typeof root {
    return i < 0
      ? root
      : multiply3D(
          matrix(parent(i)),
          compose3D(vector(local.positions, i * 3), rotation(i), vector(local.scales, i * 3)),
        )
  }
  function set(name: string, target: Quaternion3D) {
    const i = index(name),
      { x, y, z, w } = orientation(parent(i))
    const q = product({ x: -x, y: -y, z: -z, w }, target)
    const length = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w)
    local.rotations.splice(i * 4, 4, q.x / length, q.y / length, q.z / length, q.w / length)
  }
  const place = (name: string) => transform3D(matrix(index(name)), { x: 0, y: 0, z: 0 })
  function limb(part: string, end: string, side: string, target: Vector3D, pole: Vector3D) {
    const a = 'upper' + part + side,
      b = 'lower' + part + side,
      tip = end + side
    const change = twoBone3D(place(a), place(b), place(tip), target, transform3D(root, pole, 0))
    const lower = product(change.lower, orientation(index(b)))
    set(a, product(change.upper, orientation(index(a))))
    set(b, lower)
  }
  function rotate(name: string, axis: keyof Vector3D, angle: number) {
    const q = turn(axis, angle)
    set(name, product({ ...transform3D(root, q, 0), w: q.w }, orientation(index(name))))
  }
  return {
    root,
    place,
    limb,
    set,
    rotate,
    flex(name: string, angle: number) {
      const i = index(name)
      const q = product(rotation(i), turn('z', angle))
      local.rotations.splice(i * 4, 4, q.x, q.y, q.z, q.w)
    },
    blendFromPose(names: string[], weight: number) {
      if (weight >= 1) return
      const saved = names.map((name) => [index(name), rotation(index(name))] as const)
      return () => {
        for (const [i, start] of saved) {
          const end = rotation(i)
          const dot = start.x * end.x + start.y * end.y + start.z * end.z + start.w * end.w
          const amount = dot < 0 ? -weight : weight
          const mix = (a: number, b: number) => (1 - weight) * a + amount * b
          const x = mix(start.x, end.x),
            y = mix(start.y, end.y),
            z = mix(start.z, end.z),
            w = mix(start.w, end.w)
          const length = Math.sqrt(x * x + y * y + z * z + w * w)
          local.rotations.splice(4 * i, 4, x / length, y / length, z / length, w / length)
        }
      }
    },
    reset: (name: string) => set(name, bindTurn(index(name))),
    has: (name: string) => index(name) >= 0,
    rotateAround(name: string, axis: Vector3D, angle: number) {
      const scale = sine(angle / 2)
      const q = { x: axis.x * scale, y: axis.y * scale, z: axis.z * scale, w: cosine(angle / 2) }
      set(name, product(q, orientation(index(name))))
    },
    bind: (name: string) => rig.joints[index(name)]!.bind,
    move: (axis: number, by: number) => {
      const i = index('hips') * 3 + axis
      local.positions[i] = local.positions[i]! + by
    },
  }
}
export type Frame3D = ReturnType<typeof frame3D>
