import { dot3D, clamp, add3D, subtract3D, length3D, secondsFromTicks, type Vector3D } from '@automataframework/core'
import type { FigureCloth3D } from '@automataframework/3d'
import { collide3D, scaled3D, type Particle3D } from '../xpbd/xpbd.ts'
import { secondary3D } from '../secondary/secondary.ts'

function transform(rows: Float32Array, joint: number, { x, y, z }: Vector3D) {
  const row = (i: number) => rows[i]! * x + rows[i + 1]! * y + rows[i + 2]! * z + rows[i + 3]!
  const start = joint * 12
  return { x: row(start), y: row(start + 4), z: row(start + 8) }
}
export function cloth3D({ particles, order, rig }: Pick<FigureCloth3D, 'particles' | 'order' | 'rig'>) {
  if (particles.length > 128) throw RangeError('A cloth lattice needs at most 128 particles.')
  const offsets = new Float32Array(4 * particles.length)
  const rest = particles.map(({ position }) => ({ x: position[0]!, y: position[1]!, z: position[2]! }))
  // Limit travel near the scalp while leaving long ends free to sway.
  const crown = particles.reduce(
    (highest, { mesh, pinned }, i) => (mesh === 'hair' && pinned && rest[i]!.y > highest ? rest[i]!.y : highest),
    -Infinity,
  )
  const limits = particles.map(({ mesh }, i) =>
    mesh === 'hair' ? clamp(0.55 * (crown - rest[i]!.y) ** 2, 0, 0.05) : 0.005,
  )
  const points: Particle3D[] = particles.map(({ pinned }, i) => ({
    position: { ...rest[i]! },
    previous: { ...rest[i]! },
    pinned,
  }))
  const springs = (['hair', 'soft'] as const).map((region) =>
    secondary3D(
      region,
      points,
      particles.flatMap(({ mesh }, i) => (mesh === region ? [i] : [])),
      rest,
    ),
  )
  const bones = rig.joints.map(({ bind, name, parent }, i) => ({
    slot: order.indexOf(i),
    // A root pelvis has no upstream segment. Its capsule is a sphere.
    parent: parent < 0 && /hips|pelvis/i.test(name) ? i : parent,
    origin: { x: bind[12]!, y: bind[13]!, z: bind[14]! },
    radius: /spine|pelvis|hips/i.test(name) ? 0.09 : /arm|thigh|upperleg|neck/i.test(name) ? 0.038 : 0,
  }))
  // Choose one nearby rig segment per node once in bind space.
  const segments = bones.flatMap(({ slot, parent, radius }, index) => {
    if (slot < 0 || parent < 0 || bones[parent]!.slot < 0 || !radius) return []
    return [{ start: bones[parent]!, end: bones[index]!, radius }]
  })
  const contacts = rest.map((point) => {
    let nearest = Infinity
    let selected: (typeof segments)[number] | undefined
    for (const segment of segments) {
      const a = segment.start.origin,
        b = segment.end.origin
      const axis = subtract3D(b, a)
      const along = clamp(dot3D(subtract3D(point, a), axis) / (dot3D(axis, axis) || 1))
      const gap = length3D(subtract3D(point, add3D(a, scaled3D(axis, along)))) - segment.radius
      if (gap < nearest) {
        nearest = gap
        selected = segment
      }
    }
    return selected
  })
  const targets = rest.map((point) => ({ ...point }))
  const hems = particles.map(({ neighbors }) => neighbors[0])
  const seconds = secondsFromTicks(1)
  let last = NaN
  function step(rows: Float32Array, tick: number, wind = 0) {
    if (tick === last) return offsets
    const reset = tick !== last + 1
    last = tick
    particles.forEach(({ joints, weights }, i) => {
      const target = targets[i]!
      target.x = target.y = target.z = 0
      for (let slot = 0; slot < 4; slot++) {
        const weight = weights[slot]!
        if (weight) add3D(target, scaled3D(transform(rows, joints[slot]!, rest[i]!), weight), target)
      }
    })
    const capsules = new Map(
      segments.map((segment) => {
        const { start, end, radius } = segment
        return [
          segment,
          { start: transform(rows, start.slot, start.origin), end: transform(rows, end.slot, end.origin), radius },
        ]
      }),
    )
    for (let iteration = reset ? -30 : 0; iteration <= 0; iteration++) {
      points.forEach((point, i) => {
        const target = targets[i]!
        if (point.pinned || iteration === -30) {
          point.previous = { ...target }
          point.position = { ...target }
        }
        if (point.pinned || particles[i]!.mesh !== 'garment') return
        const force = scaled3D(subtract3D(target, point.position), 180)
        const neighbor = hems[i]
        if (neighbor !== undefined)
          add3D(force, scaled3D(subtract3D(points[neighbor]!.position, targets[neighbor]!), 45), force)
        force.x += wind
        force.y -= 2
        const velocity = scaled3D(subtract3D(point.position, point.previous), 0.86)
        point.previous = point.position
        point.position = add3D(add3D(point.position, velocity), scaled3D(force, seconds * seconds))
      })
      for (const spring of springs) spring(targets, wind, seconds)
      points.forEach(({ position, pinned }, i) => {
        if (pinned) return
        const target = targets[i]!
        const contact = contacts[i]
        if (contact) collide3D(position, capsules.get(contact)!)
        const limit = limits[i]!
        const delta = subtract3D(position, target)
        const distance = length3D(delta)
        if (distance > limit) add3D(target, scaled3D(delta, limit / distance), position)
        const { x, y, z } = subtract3D(position, target)
        offsets.set([x, y, z], i * 4)
      })
    }
    return offsets
  }
  return {
    offsets,
    step,
    reset() {
      last = NaN
    },
  }
}
