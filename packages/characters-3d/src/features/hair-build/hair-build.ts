import type { Appearance3D } from '../appearance-schema/schema.ts'
import { type BodyMesh, surface } from '../garment-fit/garment-fit.ts'

export function buildHair3D(body: BodyMesh, hair: Appearance3D['hair']) {
  const head = body.rig.joints.findIndex((joint) => joint.name === 'head')
  const bind = body.rig.joints[head]!.bind
  const center = bind[12]!,
    front = bind[14]!
  let crown = bind[13]!,
    radius = 0
  for (let i = 0; i < body.positions.length; i += 3) {
    if (body.joints[(i / 3) * 4] !== head) continue
    crown = Math.max(crown, body.positions[i + 1]!)
    radius = Math.max(radius, Math.abs(body.positions[i]! - center))
  }
  const height = crown - body.rig.joints.find((joint) => joint.name === 'neck_02')!.bind[13]!
  const positions: number[] = [],
    indices: number[] = [],
    coordinates: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    pins: number[] = []
  function strip(steps: number, path: (t: number) => number[]) {
    const start = positions.length / 3
    pins.push(start, start + 1)
    for (let row = 0; row <= steps; row++) {
      const t = row / steps
      const point = path(t)
      const width = point[3]! * (1 - t * hair.taper)
      const index = start + row * 2
      for (const side of [-1, 1]) {
        positions.push(
          center + radius * (point[0]! + side * width * (point[4] ?? 1)),
          crown - height * point[1]!,
          front + radius * (point[2]! + side * width * (point[5] ?? 0)),
        )
        coordinates.push((side + 1) / 2, t)
        joints.push(head, 0, 0, 0)
        weights.push(1, 0, 0, 0)
      }
      if (row) indices.push(index - 2, index, index - 1, index - 1, index, index + 1)
    }
  }
  const spans = hair.guide.length - 1
  for (let lock = 0; lock < hair.locks; lock++) {
    const side = lock % 2 === 0 ? 1 : -1
    const count = Math.ceil((hair.locks - (lock % 2)) / 2)
    const fraction = (Math.floor(lock / 2) + 0.5) / count
    const span = Math.floor(fraction * spans)
    const start = hair.guide[span]!,
      end = hair.guide[span + 1]!
    const value = (axis: number) => start[axis]! + (end[axis]! - start[axis]!) * (fraction * spans - span)
    const angle = Math.PI * value(0)
    const width = value(1)
    strip(24, (t) => {
      const sweep = Math.sin((t * Math.PI) / 2)
      const spread = (width * Math.PI) / (2 * count)
      return [
        hair.part * (1 - sweep) + side * width * Math.sin(angle) * sweep,
        value(2) * (1 - Math.cos((t * Math.PI) / 2)) - 0.025 * (1 - t),
        width * Math.cos(angle) * (1 + 0.16 * sweep),
        spread,
        Math.cos(angle) * side,
        -Math.sin(angle),
      ]
    })
  }
  for (const piece of hair.pieces ?? []) {
    strip(24, (t) => {
      const blend = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]
      const axes = [0, 1, 2].map((axis) =>
        piece.guide.reduce((sum, point, index) => sum + point[axis]! * blend[index]!, 0),
      )
      return [...axes, piece.width / 2]
    })
  }
  return surface(positions, indices, coordinates, joints, weights, pins)
}
