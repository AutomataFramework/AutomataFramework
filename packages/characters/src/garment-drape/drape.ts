import { guard } from '../garment-clearance/guard.ts'
import { add3D, subtract3D, dot, cross, normalize3D, length3D, clamp, type Vector3D } from '@automataframework/core'
import { bindSurface3D, landmarks3D, point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'
import type { stitchGarment } from '../garment-cut/seams.ts'
import { distanceConstraint3D, collide3D } from './constraints.ts'
import { smoothNormals3D } from '../body/body.ts'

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
  const length = dot(edge, edge) || 1
  return { a, edge, length }
}
function surfaceContacts(body: BodyMesh) {
  const arms = body.rig.joints.map(({ name }) => /^(upperarm|lowerarm|hand)_/.test(name))
  const vertices = Array.from({ length: body.positions.length / 3 }, (_, i) => point3D(body.positions, 3 * i))
  const triangles = Array.from({ length: body.indices.length / 3 }, (_, i) => {
    const a = vertices[body.indices[3 * i]!]!,
      b = vertices[body.indices[3 * i + 1]!]!,
      c = vertices[body.indices[3 * i + 2]!]!
    const normal = normalize3D(cross(subtract3D(b, a), subtract3D(c, a)))
    const edges = [border(a, b), border(b, c), border(c, a)].map((edge) => ({
      a: edge.a,
      edge: edge.edge,
      length: edge.length,
      inward: cross(normal, edge.edge),
    }))
    const solid = dot(normal, normal) > 0
    const heart = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3 }
    const wide = Math.max(...[a, b, c].map((corner) => length3D(subtract3D(corner, heart)))) + 1e-6
    return {
      i,
      arm: [0, 1, 2].some((k) => arms[body.joints[4 * body.indices[3 * i + k]!]!]),
      normal,
      solid,
      edges,
      a,
      b,
      c,
      heart,
      wide,
      low: Math.min(a.y, b.y, c.y),
      high: Math.max(a.y, b.y, c.y),
    }
  })
  const lows = Float64Array.from(triangles, ({ low }) => low),
    highs = Float64Array.from(triangles, ({ high }) => high)
  return (point: Vector3D, ease: number) => {
    const reach = ease + 0.025
    const near: typeof triangles = []
    for (let i = 0; i < triangles.length; i++) {
      if (lows[i]! > point.y + reach || highs[i]! < point.y - reach) continue
      const { a } = triangles[i]!
      if (Math.abs(a.x - point.x) < reach + 0.1 && Math.abs(a.z - point.z) < reach + 0.1) near.push(triangles[i]!)
    }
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
    const delta = { x: 0, y: 0, z: 0 },
      correctionVector = { ...delta }
    function nearestSurface(torso = false) {
      let best = Infinity,
        away = Infinity,
        contact: Vector3D | undefined
      let nearest: (typeof near)[number] | undefined
      for (const face of near) {
        if (torso && face.arm) continue
        const { normal, solid, edges, a, heart, wide } = face
        // A face is no nearer than the sphere around it.
        const hx = point.x - heart.x,
          hy = point.y - heart.y,
          hz = point.z - heart.z
        if (hx * hx + hy * hy + hz * hz > (away + wide) * (away + wide)) continue
        const height = normal.x * (point.x - a.x) + normal.y * (point.y - a.y) + normal.z * (point.z - a.z)
        if (height * height > best || !solid) continue
        let closest = Infinity

        for (const { a: start, edge, inward, length } of edges) {
          const x = point.x - start.x,
            y = point.y - start.y,
            z = point.z - start.z
          if (inward.x * x + inward.y * y + inward.z * z >= 0) continue
          const along = clamp((edge.x * x + edge.y * y + edge.z * z) / length)
          const dx = x - edge.x * along,
            dy = y - edge.y * along,
            dz = z - edge.z * along
          const squared = dx * dx + dy * dy + dz * dz
          if (squared < closest) {
            closest = squared
            delta.x = dx
            delta.y = dy
            delta.z = dz
          }
        }
        const outside = closest < Infinity
        const squared = outside ? closest : height * height
        if (squared >= best) continue
        nearest = face
        best = squared
        const distance = (away = Math.sqrt(squared))
        const correction = ease - (height < 0 ? -distance : distance)
        if (correction <= 0) {
          contact = undefined
          continue
        }
        const outsideEdge = outside && distance > 0
        const outward = outsideEdge ? delta : normal
        const sign = outsideEdge ? (height < 0 ? -1 : 1) / distance : 1
        correctionVector.x = outward.x * sign * correction
        correctionVector.y = outward.y * sign * correction
        correctionVector.z = outward.z * sign * correction
        contact = correctionVector
      }
      return { nearest, contact }
    }
    return (settle = false, torso = false, valid?: (next: Vector3D) => boolean) => {
      if (settle) escapeFold()
      const initial = point.z
      const direction = point.z >= 0 ? 1 : -1
      // In a narrow crease two opposing surfaces can alternate contacts.
      // Slide toward the opening until the full thickness clears both.
      for (let attempt = 0; attempt < (settle ? 32 : 1); attempt++) {
        const { nearest, contact } = nearestSurface()
        if (!contact || length3D(contact) < 1e-7) return torso && nearest?.arm ? nearestSurface(true).nearest : nearest
        if (attempt >= 3) {
          const z = initial + direction * (attempt - 2) * 0.004
          if (valid && !valid({ ...point, z })) return nearest
          point.z = z
        } else add3D(point, contact, point)
        if (!settle) return nearest
      }
      return nearestSurface(torso).nearest
    }
  }
}

/**
 * Drapes a garment mesh around a body.
 * @param body - Body surface to fit.
 * @param mesh - Garment geometry to drape.
 */
export function drapeGarment(body: BodyMesh, mesh: ReturnType<typeof stitchGarment>) {
  return drapePanels(body, mesh, new Set())
}

export function drapePanels(body: BodyMesh, mesh: ReturnType<typeof stitchGarment>, torso: Set<number>) {
  const pins = new Set(mesh.pins)
  const segments = capsules(body)
  const contacts = surfaceContacts(body)
  const points = mesh.ease.map((_, i) => point3D(mesh.positions, i * 3))
  const valid = guard(mesh.indices, points.length, (i) => points[i]!)
  const particles = mesh.ease.map((gap, index) => {
    const position = points[index]!
    const project = contacts(position, gap + mesh.thickness / 2)
    const bounds = segments.map(({ start, end, radius }) => ({
      start,
      end,
      radius: radius + gap,
      low: Math.min(start.y, end.y) - radius - gap - 1e-6,
      high: Math.max(start.y, end.y) + radius + gap + 1e-6,
    }))
    function push() {
      for (const capsule of bounds)
        if (position.y >= capsule.low && position.y <= capsule.high) collide3D(position, capsule)
    }
    push()
    project(true, false, (next) => valid(index, next))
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
    const face = project(true, torso.has(index), (next) => valid(index, next))
    if (face) {
      const { a, b, c, i } = face
      const ab = subtract3D(b, a),
        ac = subtract3D(c, a),
        ap = subtract3D(position, a)
      const normal = cross(ab, ac),
        area = dot(normal, normal) || 1
      const u = clamp(dot(cross(ap, ac), normal) / area),
        v = clamp(dot(cross(ab, ap), normal) / area, 0, 1 - u)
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
