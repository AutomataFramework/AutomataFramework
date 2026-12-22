import type { Rig3D } from '@automataframework/3d/scene'
import type { SecondaryNode3D } from '../secondary/secondary.ts'
import { point3D } from '../garment-fit/garment-fit.ts'
import { length3D, subtract3D, dot3D, clamp } from '@automataframework/core'

type Envelope = Extract<SecondaryNode3D, { kind: 'flexion' }>
export function envelopes3D(rig: Rig3D, positions: Float32Array) {
  return rig.joints.flatMap(({ name, bind }, joint) => {
    const [bone, side] = name.split('_')
    if (!/^(upperarm|lowerarm|thigh|calf)_[lr]$/.test(name)) return []
    const center = point3D(bind, 12)
    const outside = side === 'l' ? 1 : -1
    const face = bone === 'lowerarm' ? -1 : bone === 'calf' ? 1 : 0
    const normal = { x: face ? 0 : outside, y: 0, z: face }
    const down = bone === 'lowerarm' ? 0.7 : 0.8
    const direction: Envelope['direction'] = face ? [0, -down, face * Math.sqrt(1 - down * down)] : [outside, 0, 0]
    const radius = bone === 'lowerarm' ? 0.16 : 0.19
    function weight(vertex: number) {
      const delta = subtract3D(point3D(positions, vertex * 3), center)
      return clamp(dot3D(delta, normal) / 0.035) * clamp(1 - length3D(delta) / radius)
    }
    const node: Envelope = { kind: 'flexion', joint, direction, gain: face ? 0.055 : 0.018 }
    for (let i = 0; i < positions.length / 3; i++) if (weight(i) > 0) return [{ node, weight }]
    return []
  })
}
