import {
  add3D,
  clamp,
  cosine,
  distance3D,
  multiplyQuaternions,
  normalize3D,
  scale3D,
  seededRandom,
  sine,
  subtract3D,
} from '@automataframework/core'
import { alignRigs, fitPose, humanJoints, type Rig } from '../../../src/scene.ts'

function difference(first: Float32Array, second: Float32Array, start: number) {
  let dot = 0
  let left = 0
  let right = 0
  for (let index = start; index < start + 4; index++) {
    dot += first[index]! * second[index]!
    left += first[index]! * first[index]!
    right += second[index]! * second[index]!
  }
  return Math.acos(clamp(Math.abs(dot) / Math.sqrt(left * right))) * (360 / Math.PI)
}

const names = new Set<string>(Object.values(humanJoints))
function sample(rig: Rig, random: () => number) {
  const rotations = new Float32Array(rig.joints.length * 4)
  for (const [index, joint] of rig.joints.entries()) {
    let turn = joint.rotation3D
    if (names.has(joint.name)) {
      const angle = random() - 0.5
      const axis = { x: random() - 0.5, y: random() - 0.5, z: random() - 0.5 }
      turn = multiplyQuaternions(turn, { ...scale3D(normalize3D(axis), sine(angle)), w: cosine(angle) })
    }
    rotations.set([turn.x, turn.y, turn.z, turn.w], index * 4)
  }
  return rotations
}

export async function poseResults(first: Rig, second: Rig) {
  const random = seededRandom(0x4a17)
  const boy = { rig: first, map: humanJoints }
  const girl = { rig: second, map: humanJoints }
  const forward = alignRigs(boy, girl)
  const backward = alignRigs(girl, boy)
  const output = new Float64Array(500 * ((first.joints.length + second.joints.length) * 4 + 6))
  let offset = 0
  let maximum = 0
  for (let index = 0; index < 1000; index++) {
    const [source, target] = index % 2 ? [girl, boy] : [boy, girl]
    const [there, back] = index % 2 ? [backward, forward] : [forward, backward]
    const rotations = sample(source.rig, random)
    const hips3D = { x: random() - 0.5, y: random() + 0.5, z: random() - 0.5 }
    const fitted = fitPose({ ...source, rotations, hips3D }, target, there)
    output.set(fitted.rotations, offset)
    offset += fitted.rotations.length
    output.set([fitted.hips3D.x, fitted.hips3D.y, fitted.hips3D.z], offset)
    offset += 3
    const absolute = add3D(back.sourceHips3D, fitted.hips3D)
    const returned = fitPose({ ...target, rotations: fitted.rotations, hips3D: absolute }, source, back)
    if (distance3D(returned.hips3D, subtract3D(hips3D, there.sourceHips3D)) > 1e-6) throw Error('Hip drift')
    for (const [joint, entry] of source.rig.joints.entries()) {
      if (!names.has(entry.name)) continue
      maximum = Math.max(maximum, difference(rotations, returned.rotations, joint * 4))
    }
  }
  if (!output.every(Number.isFinite)) throw Error('Non-finite fit')
  const digest = await crypto.subtle.digest('SHA-256', output)
  return { hash: Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(''), maximum }
}
