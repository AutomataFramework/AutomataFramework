import { dot, float, int, length, Loop, smoothstep, screenUV, vec4 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { clamp } from '@automataframework/core'
import { isFigureBatch, type DrawList } from '../../draw/list.ts'
import type { Rig } from '../../rig/rig.ts'
import { rows, type Row, type Triple } from '../../shaders/shared/records.ts'
import { physicalOcclusion } from '../../shaders/occlusion/horizons.ts'
import { filmCopy } from '../../shaders/film/screen/resolve.ts'
import { imageAt } from '../../shaders/shared/screen.ts'

const capacity = 32
const header = 1
const stride = 2
const rowCount = header + stride * capacity

// A skin matrix transforms a bind-space joint centre to its current world position.
function centre(rig: Rig, pose: Float32Array, joint: number, slot: number) {
  const { bind } = rig.joints[joint]!
  return [0, 1, 2].map((axis) => {
    const row = slot * 12 + axis * 4
    return pose[row]! * bind[12]! + pose[row + 1]! * bind[13]! + pose[row + 2]! * bind[14]! + pose[row + 3]!
  })
}

export function capsuleBlock(limit: number, sun: Float32Array) {
  if (!limit) return
  const data = new Float32Array(rowCount * 4)
  return {
    data,
    source: capsuleOcclusion,
    bind(node: import('../../render-graph/types.ts').RenderNode) {
      const refresh = node.update
      node.update = (frame) => {
        this.update(frame.draws)
        refresh?.(frame)
      }
    },
    update(draws: DrawList) {
      let count = 0
      const seen = new Set<Float32Array>()
      function collect(
        batch: DrawList['solid']['draws'][number] & {
          skeleton?: Rig
          poseRows?: Float32Array
          jointOrder?: readonly number[]
        },
      ) {
        const { skeleton: rig, poseRows, jointOrder } = batch
        if (!isFigureBatch(batch) || !rig || batch.opacity === 0) return
        const pose = poseRows ?? batch.joints
        if (count >= limit || count >= capacity || seen.has(pose)) return
        seen.add(pose)
        const slots = jointOrder && new Map(jointOrder.map((joint, slot) => [joint, slot]))
        for (const [index, joint] of rig.joints.entries()) {
          if (count >= limit || count >= capacity) break
          if (joint.parent < 0) continue
          const parent = slots ? slots.get(joint.parent) : joint.parent
          const child = slots ? slots.get(index) : index
          if (parent === undefined || child === undefined || (Math.max(parent, child) + 1) * 12 > pose.length) continue
          const start = centre(rig, pose, joint.parent, parent)
          const end = centre(rig, pose, index, child)
          const squared = end.reduce((sum, value, axis) => sum + (value - start[axis]!) ** 2, 0)
          const radius = clamp(Math.sqrt(squared) * 0.23, 0.035, 0.18)
          data.set([...start, radius, ...end, batch.opacity ?? 1], (header + stride * count++) * 4)
        }
      }
      for (const batch of draws.solid.draws) collect(batch)
      for (const group of draws.faded) for (const batch of group.draws) collect(batch)
      data.set(sun.subarray(0, 3))
      data[3] = count
    },
  }
}

export function capsuleVisibility(point: Triple, sun: Triple, start: Row, end: Row) {
  const project = (vector: Triple) => vector.sub(sun.mul(dot(vector, sun)))
  const offset = start.xyz.sub(point)
  const bone = end.xyz.sub(start.xyz)
  const axis = project(bone)
  const fraction = dot(project(offset), axis).negate().div(dot(axis, axis).max(0.000001)).clamp(0, 1)
  const delta = offset.add(bone.mul(fraction))
  const height = dot(delta, sun)
  const spread = start.w.mul(0.35).add(height.max(0).mul(0.12))
  const distance = length(project(delta))
  const cover = smoothstep(start.w.sub(spread), start.w.add(spread), distance).oneMinus()
  const above = smoothstep(0, start.w, height).mul(smoothstep(0, 0.05, sun.y))
  return cover.mul(above).mul(end.w).mul(0.72).oneMinus()
}

export const capsuleOcclusion: ShaderSource = {
  ...physicalOcclusion,
  name: 'bone and contact occlusion',
  inputs: [...physicalOcclusion.inputs, { name: 'capsules', type: 'vec4', length: rowCount }],
  build(context) {
    const read = rows(context.input, 'capsules')
    const light = read(header - 1)
    function visibility(point: Triple) {
      const result = float(1).toVar()
      const sun = light.xyz.div(length(light.xyz).max(0.00001))
      Loop(int(light.w), ({ i }) => {
        const row = i.mul(stride).add(header)
        const start = read(row),
          end = read(row.add(1))
        result.assign(result.min(capsuleVisibility(point, sun, start, end)))
      })
      return result
    }
    const scoped = { ...context, capsuleVisibility: visibility }
    return physicalOcclusion.build(scoped)
  },
}

export const capsuleCopy: ShaderSource = {
  ...filmCopy,
  name: 'bone shadow resolve',
  inputs: [...filmCopy.inputs, { name: 'visibility', type: 'texture' }],
  build(context) {
    const colour = filmCopy.build(context).colour as import('three/webgpu').Node<'vec4'>
    const green = imageAt(context.input, 'visibility').sample(screenUV).level(float(0)).g
    return { colour: vec4(colour.rgb.mul(green), colour.a) }
  },
}
