import { add3D, subtract3D, dot3D, cross3D, normalize3D, length3D, clamp, type Vector3D } from '@automataframework/core'
import { bindSurface3D, landmarks3D, point3D, type BodyMesh } from '../garment-fit/garment-fit.ts'
import type { stitchGarment3D } from '../garment-seams/seams.ts'
import { distanceConstraint3D, collide3D, scaled3D } from '../xpbd/xpbd.ts'
import { smoothNormals3D } from '../body-shape/body.ts'

function capsules(body: BodyMesh) {
  const joint = landmarks3D(body)
  const segment = (from: string, to: string, radius: number) => ({ start: joint(from), end: joint(to), radius })
  function toes(side: string) {
    const ball = joint('ball' + side)
    const sign = side === '_l' ? 1 : -1
    const radius = ball.y
    const start = { x: ball.x - 0.65 * radius * sign, y: radius, z: ball.z + 2.1 * radius }
    const end = { ...start, x: ball.x + sign * radius, z: start.z - radius * 0.35 }
    return { start, end, radius }
  }
  return [
    segment('pelvis', 'spine_05', 0.068),
    segment('neck_01', 'head', 0.037),
    ...['_l', '_r'].flatMap((side) => [
      segment('upperarm' + side, 'lowerarm' + side, 0.032),
      segment('lowerarm' + side, 'hand' + side, 0.023),
      segment('thigh' + side, 'calf' + side, 0.044),
      segment('calf' + side, 'foot' + side, 0.029),
      toes(side),
    ]),
  ]
}

function border(a: Vector3D, b: Vector3D) {
  const edge = subtract3D(b, a)
  const length = dot3D(edge, edge) || 1
  return { a, edge, length }
}
function surfaceContacts(body: BodyMesh) {
  const vertices = Array.from({ length: body.positions.length / 3 }, (_, i) => point3D(body.positions, 3 * i))
  const triangles = Array.from({ length: body.indices.length / 3 }, (_, i) => {
    const a = vertices[body.indices[3 * i]!]!,
      b = vertices[body.indices[3 * i + 1]!]!,
      c = vertices[body.indices[3 * i + 2]!]!
    const normal = normalize3D(cross3D(subtract3D(b, a), subtract3D(c, a)))
    const edges = [border(a, b), border(b, c), border(c, a)].map((edge) => ({
      a: edge.a,
      edge: edge.edge,
      length: edge.length,
      inward: cross3D(normal, edge.edge),
    }))
    return { i, normal, edges, a, b, c, low: Math.min(a.y, b.y, c.y), high: Math.max(a.y, b.y, c.y) }
  })
  return (point: Vector3D, ease: number) => {
    const reach = ease + 0.025
    const near = triangles.filter(
      ({ low, high, a }) =>
        low <= point.y + reach &&
        high >= point.y - reach &&
        Math.abs(a.x - point.x) < reach + 0.1 &&
        Math.abs(a.z - point.z) < reach + 0.1,
    )
    function escapeFold() {
      let front = Infinity,
        back = -Infinity
      for (const { a, b, c, normal, low, high } of near) {
        if (point.y < low || point.y > high || normal.z === 0) continue
        const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
        const u = ((point.x - a.x) * (c.y - a.y) - (point.y - a.y) * (c.x - a.x)) / area
        const v = ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)) / area
        if (u < 0 || v < 0 || u + v > 1) continue
        const z = a.z + (b.z - a.z) * u + (c.z - a.z) * v
        if (z > point.z) front = Math.min(front, z)
        if (z < point.z) back = Math.max(back, z)
      }
      if (Number.isFinite(front) && Number.isFinite(back))
        point.z = front - point.z < point.z - back ? front + ease : back - ease
    }
    function nearestSurface() {
      let best = Infinity,
        contact: Vector3D | undefined
      let nearest: (typeof near)[number] | undefined
      for (const face of near) {
        const { normal, edges, a } = face
        const height = dot3D(normal, subtract3D(point, a))
        if (height * height > best || !dot3D(normal, normal)) continue
        let closest = Infinity,
          delta: Vector3D | undefined
        for (const { a: start, edge, inward, length } of edges) {
          const local = subtract3D(point, start)
          if (dot3D(inward, local) >= 0) continue
          const difference = subtract3D(local, scaled3D(edge, clamp(dot3D(edge, local) / length)))
          const squared = dot3D(difference, difference)
          if (squared < closest) {
            closest = squared
            delta = difference
          }
        }
        const squared = delta ? closest : height * height
        if (squared >= best) continue
        nearest = face
        best = squared
        const distance = Math.sqrt(squared)
        const direction = delta && distance > 0 ? scaled3D(delta, (height < 0 ? -1 : 1) / distance) : normal
        const correction = ease - (height < 0 ? -distance : distance)
        contact = correction > 0 ? scaled3D(direction, correction) : undefined
      }
      return { nearest, contact }
    }
    return (settle = false) => {
      if (settle) escapeFold()
      const initial = point.z
      const direction = point.z >= 0 ? 1 : -1
      // In a narrow crease two opposing surfaces can alternate contacts.
      // Slide toward the opening until the full thickness clears both.
      for (let attempt = 0; attempt < (settle ? 32 : 1); attempt++) {
        const { nearest, contact } = nearestSurface()
        if (!contact || length3D(contact) < 1e-7) return nearest
        if (attempt >= 3) point.z = initial + direction * (attempt - 2) * 0.004
        else add3D(point, contact, point)
        if (!settle) return nearest
      }
      return nearestSurface().nearest
    }
  }
}

export function drapeGarment3D(body: BodyMesh, mesh: ReturnType<typeof stitchGarment3D>) {
  const pins = new Set(mesh.pins)
  const segments = capsules(body)
  const contacts = surfaceContacts(body)
  const particles = mesh.ease.map((gap, index) => {
    const position = point3D(mesh.positions, 3 * index)
    const project = contacts(position, gap + mesh.thickness / 2)
    const bounds = segments.map((segment) => ({ start: segment.start, end: segment.end, radius: segment.radius + gap }))
    function push() {
      for (const capsule of bounds) collide3D(position, capsule)
    }
    push()
    project(true)
    return { position, previous: { ...position }, pinned: pins.has(index), push, project }
  })
  const constraints = mesh.links.map(([first, last]) => {
    const a = particles[first]!,
      b = particles[last]!
    return distanceConstraint3D(a, b, length3D(subtract3D(a.position, b.position)), 0)
  })
  for (let iteration = 0; iteration < 120; iteration++) {
    for (const particle of particles) if (!particle.pinned) particle.position.y -= 0.00015
    for (const solve of constraints) solve(1, true)
    for (const particle of particles)
      if (!particle.pinned) {
        particle.push()
        if (iteration % 10 === 9) particle.project()
      }
  }
  const positions = new Float32Array(mesh.positions.length)
  const joints: number[] = [],
    weights: number[] = []
  for (const [index, { position, project }] of particles.entries()) {
    const face = project(true)
    if (face) {
      const { a, b, c, i } = face
      const ab = subtract3D(b, a),
        ac = subtract3D(c, a),
        ap = subtract3D(position, a)
      const normal = cross3D(ab, ac),
        area = dot3D(normal, normal) || 1
      const u = clamp(dot3D(cross3D(ap, ac), normal) / area),
        v = clamp(dot3D(cross3D(ab, ap), normal) / area, 0, 1 - u)
      bindSurface3D(
        body,
        [
          [body.indices[3 * i]!, 1 - u - v],
          [body.indices[3 * i + 1]!, u],
          [body.indices[3 * i + 2]!, v],
        ],
        joints,
        weights,
      )
    } else {
      joints.push(...mesh.joints.slice(4 * index, 4 * index + 4))
      weights.push(...mesh.weights.slice(4 * index, 4 * index + 4))
    }
    positions.set([position.x, position.y, position.z], 3 * index)
  }
  return { ...mesh, joints, weights, positions, normals: smoothNormals3D(positions, mesh.indices) }
}
