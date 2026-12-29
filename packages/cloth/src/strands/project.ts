import { clamp } from '@automataframework/core'
import type { ClothCollider } from '@automataframework/3d'

export type Triple = [number, number, number]

function reject(values: Float32Array, at: number, x: number, y: number, z: number) {
  const squared = x * x + y * y + z * z
  if (!squared) return
  const scale = (values[at]! * x + values[at + 1]! * y + values[at + 2]! * z) / squared
  values[at] = values[at]! - scale * x
  values[at + 1] = values[at + 1]! - scale * y
  values[at + 2] = values[at + 2]! - scale * z
}

export function constraints(offset: Float32Array, velocity: Float32Array) {
  function correct(at: number, x: number, y: number, z: number, scale: number) {
    if (!scale || !Number.isFinite(scale)) return false
    offset[at] = offset[at]! + x * scale
    offset[at + 1] = offset[at + 1]! + y * scale
    offset[at + 2] = offset[at + 2]! + z * scale
    reject(velocity, at, x, y, z)
    return true
  }
  function contact(at: number, rest: Triple, surface: ClothCollider) {
    const start = surface.offset3D
    let x = rest[0] - (start?.x ?? 0)
    let y = rest[1] - (start?.y ?? 0)
    let z = rest[2] - (start?.z ?? 0)
    if (surface.shape === 'plane') {
      const n = surface.normal3D
      const initial = x * n.x + y * n.y + z * n.z
      const gap =
        (surface.hairOnly ? Math.max(0, initial) : initial) +
        offset[at]! * n.x +
        offset[at + 1]! * n.y +
        offset[at + 2]! * n.z
      if (gap < 0) return correct(at, n.x, n.y, n.z, (1e-7 - gap) / (n.x * n.x + n.y * n.y + n.z * n.z))
      return
    }
    if (!surface.hairOnly) {
      x += offset[at]!
      y += offset[at + 1]!
      z += offset[at + 2]!
    }
    let dx = 0,
      dy = 0
    if (surface.shape === 'capsule') {
      dx = surface.tail3D.x - (start?.x ?? 0)
      dy = surface.tail3D.y - (start?.y ?? 0)
      const dz = surface.tail3D.z - (start?.z ?? 0)
      const length = dx * dx + dy * dy + dz * dz
      const along = length ? clamp((x * dx + y * dy + z * dz) / length) : 0
      x -= along * dx
      y -= along * dy
      z -= along * dz
    }
    const distance = Math.sqrt(x * x + y * y + z * z)
    if (surface.hairOnly) {
      // The tangent at the closest rest point supports the entire capsule.
      // Inside the padded shell, allow sliding and outward motion without lifting the rest pose.
      if (!distance) return
      const inward = -(x * offset[at]! + y * offset[at + 1]! + z * offset[at + 2]!) / distance
      const excess = inward - Math.max(0, distance - surface.radius)
      if (excess > 1e-9) return correct(at, x, y, z, (excess + 1e-8) / distance)
      return
    }
    if (!(distance < surface.radius)) return
    // On the axis, choose a perpendicular. A zero-length capsule is a ball.
    if (distance < 1e-12) {
      x = dx || dy ? -dy : 1
      y = dx
      z = 0
    }
    return correct(at, x, y, z, (surface.radius + 1e-6 - distance) / Math.sqrt(x * x + y * y + z * z))
  }
  return {
    tangent(at: number, normal: Triple) {
      reject(offset, at, ...normal)
      reject(velocity, at, ...normal)
    },
    span(at: number, rest: Triple, parent: number, origin: Triple, length: number) {
      const x = rest[0] - origin[0] + offset[at]! - offset[parent]!
      const y = rest[1] - origin[1] + offset[at + 1]! - offset[parent + 1]!
      const z = rest[2] - origin[2] + offset[at + 2]! - offset[parent + 2]!
      const distance = Math.sqrt(x * x + y * y + z * z)
      if (distance) correct(at, x, y, z, length / distance - 1)
      else correct(at, 1, 0, 0, length)
    },
    limit(
      at: number,
      rest: Triple,
      surfaces: readonly ClothCollider[],
      cap: number,
      normal?: Triple,
      cone?: Triple,
      sine = 0,
    ) {
      // A cap or another surface can push the point back inside an earlier contact.
      for (let pass = 0; pass < 32; pass++) {
        let moved = false
        for (const surface of surfaces) if (contact(at, rest, surface)) moved = true
        if (normal) this.tangent(at, normal)
        if (cone) {
          const [u, v, w] = cone
          const x = offset[at]!,
            y = offset[at + 1]!,
            z = offset[at + 2]!
          const length = Math.sqrt(u * u + v * v + w * w)
          const along = (x * u + y * v + z * w) / length
          const across = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along))
          const cosine = Math.sqrt(1 - sine * sine)
          // The closest point behind the apex is the apex itself.
          if (across * cosine + along * sine <= 0 && (x || y || z)) {
            correct(at, x, y, z, -1)
            continue
          }
          const excess = sine * across - cosine * along
          if (excess > 1e-8) {
            const factor = across ? sine / across : 0
            const axial = (cosine + factor * along) / length
            moved = correct(at, u * axial - x * factor, v * axial - y * factor, w * axial - z * factor, excess) || moved
          }
        }
        const x = offset[at]!,
          y = offset[at + 1]!,
          z = offset[at + 2]!
        const length = Math.sqrt(x * x + y * y + z * z)
        if (length > cap) {
          // Leave half a Float32 epsilon so packing cannot round the length above its cap.
          correct(at, x, y, z, (cap * (1 - 1 / 16777216)) / length - 1)
          if (pass > 0 && !moved) break
        } else if (!moved) break
        // At a tight corner, tangent and cone projections can converge too slowly.
        // The authored rest point satisfies every one-sided contact.
        if (pass === 31 && surfaces.some((surface) => surface.hairOnly && contact(at, rest, surface))) {
          offset.fill(0, at, at + 3)
          velocity.fill(0, at, at + 3)
        }
      }
    },
  }
}
