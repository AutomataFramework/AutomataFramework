import { bodySupports, tailor } from '../garment-support/support.ts'
import {
  scale3D,
  add3D,
  subtract3D,
  cross,
  dot,
  normalize3D,
  clamp,
  sine,
  cosine,
  type Vector3D,
} from '@automataframework/core'
import { smoothNormals3D } from '../body/body.ts'
import type { shapeFace } from '../body/face.ts'
import type { Garment3D, Panel3D } from '../recipe-outfit/outfit.ts'
import { garmentPanels3D } from './panels.ts'
export type BodyMesh = ReturnType<typeof shapeFace>
export function surface(
  positions: number[],
  indices: number[],
  coordinates: number[],
  joints: number[],
  weights: number[],
  pins: number[],
) {
  const vertices = new Float32Array(positions)
  return {
    positions: vertices,
    indices,
    coordinates,
    joints,
    weights,
    pins,
    normals: smoothNormals3D(vertices, indices),
  }
}

const mix = (a: Vector3D, b: Vector3D, t: number) => add3D(a, scale3D(subtract3D(b, a), t))
export const point3D = (values: ArrayLike<number>, offset: number) => ({
  x: values[offset]!,
  y: values[offset + 1]!,
  z: values[offset + 2]!,
})
export function landmarks3D(body: BodyMesh) {
  const joints = new Map(body.rig.joints.map(({ name, bind }) => [name, point3D(bind, 12)]))
  return (name: string) => joints.get(name)!
}
function path(body: BodyMesh, { on, along }: Panel3D) {
  const joint = landmarks3D(body)
  const [part, side] = on.split('-')
  const bone = (name: string) => joint(name + (side === 'left' ? '_l' : '_r'))
  const up = { x: 0, y: 1, z: 0 }
  function limb() {
    switch (part) {
      case 'head':
        return [
          joint('neck_02'),
          {
            ...joint('head'),
            y: body.positions.reduce((top, x, i) => (i % 3 === 1 ? Math.max(top, x) : top), 0) - 0.001,
          },
        ]
      case 'arm':
        return [bone('upperarm'), bone('lowerarm'), bone('hand')]
      case 'hand':
        return [bone('hand'), bone('middle_03')]
      case 'leg':
        return [{ ...bone('thigh'), y: joint('pelvis').y + 0.012 }, bone('calf'), bone('foot')]
      case 'foot': {
        const ball = bone('ball')
        const toe = body.positions.reduce(
          (z, value, i) => (i % 3 === 2 && body.positions[i - 1]! < ball.y * 2 ? Math.max(z, value) : z),
          ball.z,
        )
        return [bone('foot'), ball, { ...ball, z: ball.z + (toe - ball.z) * 0.36 }]
      }
      default:
        return []
    }
  }
  const chain = limb()
  const stations = along.map(({ at, ease }) => ({ level: typeof at === 'string' ? joint(at).y : at, ease }))
  return (v: number) => {
    const level = stations[0]!.level + (stations.at(-1)!.level - stations[0]!.level) * v
    let i = 1
    while (i < stations.length - 1 && stations[i]!.level < level) i++
    const low = stations[i - 1]!,
      high = stations[i]!
    const share = clamp((level - low.level) / (high.level - low.level))
    const ease = low.ease + share * (high.ease - low.ease)
    if (on === 'torso') {
      const center = mix(joint(String(along[i - 1]!.at)), joint(String(along[i]!.at)), share)
      return { level, center, axis: up, ease }
    }
    const place = level * (chain.length - 1)
    const segment = Math.min(Math.floor(place), chain.length - 2)
    const a = chain[segment]!,
      b = chain[segment + 1]!
    return {
      level,
      center: mix(a, b, place - segment),
      axis: part === 'foot' ? normalize3D({ x: 0, y: -0.15, z: 1 }) : normalize3D(subtract3D(b, a)),
      ease,
    }
  }
}

/**
 * Fits garment panels to the body's surface.
 * @param body - Body mesh to dress.
 * @param garment - Panel and fit settings.
 */
export function fitGarment(body: BodyMesh, garment: Garment3D) {
  const grid = garmentPanels3D(garment.panels)
  const source = Array.from({ length: body.positions.length / 3 }, (_, index) => ({
    position: point3D(body.positions, 3 * index),
    normal: point3D(body.normals, 3 * index),
    index,
  }))
  const faces = Array.from({ length: body.indices.length / 3 }, (_, index) => {
    const a = source[body.indices[3 * index]!]!,
      b = source[body.indices[3 * index + 1]!]!,
      c = source[body.indices[3 * index + 2]!]!
    return { a, b, c, ab: subtract3D(b.position, a.position), ac: subtract3D(c.position, a.position) }
  })
  const positions: number[] = [],
    normals: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    ease: number[] = []
  const jointAt = landmarks3D(body)
  const midline = jointAt('pelvis').x
  const scaleByHeight = jointAt('head').y / 1.5
  for (const panel of garment.panels) {
    const frame = path(body, panel)
    const side = panel.on.endsWith('-left') ? 1 : panel.on.endsWith('-right') ? -1 : 0
    // Limit limb rays at the shoulder and hip where there is no separate inner surface.
    const reach = (panel.on.startsWith('leg') ? 0.155 : side ? 0.105 : Infinity) * scaleByHeight
    const { around, nu, nv } = panel
    for (let row = 0; row < nv; row++) {
      const { level, center, axis, ease: gap } = frame(row / (nv - 1))
      const vertical = axis.y > 0 ? axis : scale3D(axis, -1)
      const right = normalize3D(cross(vertical, { x: 0, y: 0, z: 1 }))
      const front = cross(right, vertical)
      const distances = source.map(({ position }) => dot(subtract3D(position, center), axis))
      const slice = faces.filter(({ a, b, c }) => {
        const x = distances[a.index]!,
          y = distances[b.index]!,
          z = distances[c.index]!
        return Math.min(x, y, z) <= 0 && Math.max(x, y, z) >= 0
      })
      for (let col = 0; col < nu; col++) {
        const angle = 2 * Math.PI * (around[0] + ((around[1] - around[0]) * col) / (nu - 1))
        const radial = add3D(scale3D(front, cosine(angle)), scale3D(right, sine(angle)))
        const cap = panel.on.startsWith('foot') ? clamp((level - 0.55) / 0.45) : 0
        const ray = normalize3D(add3D(scale3D(radial, 1 - cap), scale3D(axis, cap)))
        let distance = Infinity,
          normal = ray
        let corners: [number, number][] = []
        for (const { a, b, c, ab, ac } of cap ? faces : slice) {
          const p = cross(ray, ac),
            det = dot(ab, p)
          if (Math.abs(det) < 1e-12) continue
          const delta = subtract3D(center, a.position)
          const u = dot(delta, p) / det
          if (u < 0 || u > 1) continue
          const q = cross(delta, ab),
            v = dot(ray, q) / det
          if (v < 0 || u + v > 1) continue
          const depth = dot(ac, q) / det
          if (depth <= 0 || depth >= distance || depth > reach || (center.x + ray.x * depth - midline) * side < 0)
            continue
          distance = depth
          corners = [
            [a.index, 1 - u - v],
            [b.index, u],
            [c.index, v],
          ]
          normal = normalize3D(add3D(scale3D(a.normal, 1 - u - v), add3D(scale3D(b.normal, u), scale3D(c.normal, v))))
          if (dot(normal, ray) < (panel.on === 'head' ? 0.8 : 0.25)) normal = ray
        }
        // Open boundaries on the base can leave a ray between triangles.
        if (!corners.length) {
          let error = Infinity
          for (const vertex of source) {
            const delta = subtract3D(vertex.position, center)
            const depth = dot(delta, ray)
            if (depth <= 0 || depth > reach || (vertex.position.x - midline) * side < 0) continue
            const score = dot(delta, delta) - 0.95 * depth * depth
            if (score < error) {
              error = score
              distance = depth
              normal = vertex.normal
              corners = [[vertex.index, 1]]
            }
          }
        }
        const hit = corners.length === 1 ? source[corners[0]![0]]!.position : add3D(center, scale3D(ray, distance))
        const point = add3D(hit, scale3D(normal, gap + garment.thickness / 2))
        positions.push(point.x, point.y, point.z)
        normals.push(normal.x, normal.y, normal.z)
        ease.push(gap)
        bindSurface3D(body, corners, joints, weights)
      }
    }
  }
  return {
    ...grid,
    thickness: garment.thickness,
    positions: tailor(new Float32Array(positions), bodySupports(body), garment.thickness / 2),
    normals: new Float32Array(normals),
    joints,
    weights,
    ease,
  }
}

export function bindSurface3D(body: BodyMesh, corners: [number, number][], joints: number[], weights: number[]) {
  const sums = new Map<number, number>()
  for (const [index, share] of corners)
    for (let slot = 4 * index; slot < 4 * index + 4; slot++) {
      const joint = body.joints[slot]!
      sums.set(joint, (sums.get(joint) ?? 0) + body.weights[slot]! * share)
    }
  const top = [...sums].toSorted((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4)
  const sum = top.reduce((total, pair) => total + pair[1], 0) || 1
  for (let slot = 0; slot < 4; slot++) {
    joints.push(top[slot]?.[0] ?? 0)
    weights.push((top[slot]?.[1] ?? 0) / sum)
  }
}
