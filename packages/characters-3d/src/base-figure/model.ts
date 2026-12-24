import { type Result } from '@automataframework/core'
import {
  boneNames3D,
  humanJoints3D,
  readGlb3D,
  readRig3D,
  readSkin3D,
  type BoneMap3D,
  type HumanBone3D,
} from '@automataframework/3d/scene'
import type { BaseFigureTemplate3D, SkinPaintProfile3D } from '../recipe/template.ts'

const neutralPaint: SkinPaintProfile3D = {
  brow: { height: 69, centre: 51, curve: 0.006, reach: 35, thickness: 11.5 },
  browHair: { redness: 48, softness: 6.5 },
  lid: { opening: 18.5, curve: 0.01 },
  lip: { offset: 3.5, strength: 0.58 },
  lightSkinCorrection: 0,
}

const optional = new Set<HumanBone3D>(['chest', 'neck', 'leftShoulder', 'rightShoulder', 'leftToes', 'rightToes'])
export class BoneMapError extends Error {
  constructor(part: HumanBone3D, message: string) {
    super('boneMap.' + part + ' ' + message)
    this.part = part
  }
  readonly part: HumanBone3D
}

function jointNames(names: Set<string>, map?: BoneMap3D) {
  const mapped = new Map<string, HumanBone3D>()
  for (const part of Object.keys(humanJoints3D) as HumanBone3D[]) {
    const joint = map ? map[part] : humanJoints3D[part]
    if (!joint) {
      if (optional.has(part)) continue
      throw new BoneMapError(part, 'is missing.')
    }
    if (!map && optional.has(part) && !names.has(joint)) continue
    if (!names.has(joint)) throw new BoneMapError(part, 'names unknown joint "' + joint + '".')
    const prior = mapped.get(joint)
    if (prior) throw new BoneMapError(part, 'uses "' + joint + '" twice, also for ' + prior + '.')
    mapped.set(joint, part)
  }
  return boneNames3D('own', Object.fromEntries([...mapped].map(([joint, part]) => [joint, humanJoints3D[part]])))
}

function unwrap<Value>(result: Result<Value>) {
  if (!result.ok) throw new Error(result.problems[0]!.message)
  return result.value
}

function measureHead(positions: Float32Array, joints: number[], head: number) {
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity,
    back = Infinity
  let centre = 0,
    nose = 0,
    front = -Infinity
  for (let start = 0; start < positions.length; start += 3) {
    if (joints[(start / 3) * 4] !== head) continue
    const x = positions[start]! * 1000,
      y = positions[start + 1]! * 1000,
      z = positions[start + 2]! * 1000
    left = Math.min(left, x)
    right = Math.max(right, x)
    bottom = Math.min(bottom, y)
    top = Math.max(top, y)
    back = Math.min(back, z)
    if (z > front) {
      centre = x
      nose = y
      front = z
    }
  }
  if (!(bottom < nose && nose < top)) throw Error('The head needs skin above and below the nose.')
  const chin = bottom - nose
  const faceLandmarks = { centre, nose, front, eye: (top - nose) / 5, mouth: chin * 0.42, chin }
  return { faceLandmarks, bounds: { left, right, bottom, top, back, front } }
}

export function readBody3D(template: BaseFigureTemplate3D, bytes: Uint8Array) {
  const file = template.model + '.glb'
  const model = unwrap(readGlb3D(file, bytes))
  if (model.meshes.length !== 1) throw Error('Export a single skinned body surface.')
  const skin = unwrap(readSkin3D(model, file))
  const resolve = jointNames(new Set(skin.joints.map((joint) => joint.name)), template.boneMap)
  const rig = unwrap(readRig3D(model, file, resolve))
  const slots = new Map(rig.joints.map(({ name }, index) => [name, index]))
  const order = skin.joints.map(({ name }) => slots.get(resolve(name))!)
  const { indices, coordinates, material, normals, positions: source } = model.meshes[0]!
  const part = skin.primitives[0]!
  const joints = part.joints.map((slot) => order[slot]!)
  const positions = new Float32Array(source)
  const { faceLandmarks, bounds } = measureHead(positions, joints, slots.get('head')!)
  const mesh = {
    base: template.id,
    indices,
    coordinates,
    material,
    weights: part.weights,
    joints,
    positions,
    landmarks: template.faceLandmarks ?? faceLandmarks,
    skinPaint: template.skinPaint ?? structuredClone(neutralPaint),
  }
  return { rig, mesh, normals: new Float32Array(normals), faceLandmarks, bounds }
}
