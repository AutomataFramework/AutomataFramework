import { cosine, sine, type Vector3D } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'

/** A presentation-only mark. Reapply saved marks when loading a game. */
export type Decal3D = {
  readonly position3D: Vector3D
  readonly normal3D: Vector3D
  /** Width in metres. */
  readonly size: number
  /** Degrees around the surface normal. */
  readonly turn: number
  readonly material: string
  /** Seconds until transparent. Omit for a permanent mark. */
  readonly life?: number
}

function finite(point: Vector3D) {
  return Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z)
}

export function decalPool(size: number) {
  const values = new Float32Array(size * 16)
  const materials = Array.from({ length: size }, () => '')
  const start = new Float64Array(size),
    life = new Float64Array(size)
  const dirty = new Uint8Array(size)
  let cursor = 0,
    count = 0
  function axis(offset: number, vx: number, vy: number, vz: number, point: Vector3D) {
    values[offset] = vx
    values[offset + 1] = vy
    values[offset + 2] = vz
    values[offset + 3] = -(vx * point.x + vy * point.y + vz * point.z)
  }
  return {
    values,
    size,
    materials,
    get count() {
      return count
    },
    get first() {
      return count === size ? cursor : 0
    },
    add(decal: Decal3D) {
      const { position3D, normal3D, turn, material } = decal
      if (!Number.isFinite(decal.size) || !Number.isFinite(turn) || !finite(position3D) || !finite(normal3D)) return
      let nx = normal3D.x,
        ny = normal3D.y,
        nz = normal3D.z
      const normalLengthSq = nx * nx + ny * ny + nz * nz
      if (!(decal.size > 0 && normalLengthSq > 0 && (decal.life === undefined || decal.life > 0))) return
      const normalInv = 1 / Math.sqrt(normalLengthSq)
      nx *= normalInv
      ny *= normalInv
      nz *= normalInv
      // Keep the zero products in the cross product to preserve signed zeros in the texture.
      const referenceX = 0,
        referenceY = Math.abs(ny) < 0.99 ? 1 : 0,
        referenceZ = referenceY ? 0 : -1
      let rx = referenceY * nz - referenceZ * ny,
        ry = referenceZ * nx - referenceX * nz,
        rz = referenceX * ny - referenceY * nx
      const rightInv = 1 / (Math.sqrt(rx * rx + ry * ry + rz * rz) || 1)
      rx *= rightInv
      ry *= rightInv
      rz *= rightInv
      let ux = ny * rz - nz * ry,
        uy = nz * rx - nx * rz,
        uz = nx * ry - ny * rx
      const angle = (turn * Math.PI) / 180,
        c = cosine(angle),
        s = sine(angle)
      const tx = rx * c + ux * s,
        ty = ry * c + uy * s,
        tz = rz * c + uz * s
      const turnInv = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1)
      rx = tx * turnInv
      ry = ty * turnInv
      rz = tz * turnInv
      ux = ny * rz - nz * ry
      uy = nz * rx - nx * rz
      uz = nx * ry - ny * rx
      const offset = cursor * 16,
        scale = 1 / decal.size
      axis(offset, rx * scale, ry * scale, rz * scale, position3D)
      axis(offset + 4, ux * scale, uy * scale, uz * scale, position3D)
      axis(offset + 8, nx * scale, ny * scale, nz * scale, position3D)
      materials[cursor] = material
      start[cursor] = NaN
      life[cursor] = (decal.life ?? Infinity) * 1000
      dirty[cursor] = 1
      cursor = (cursor + 1) % size
      count = Math.min(count + 1, size)
    },
    clear() {
      count = cursor = 0
    },
    refresh() {
      dirty.fill(1, 0, count)
    },
    flush(milliseconds: number, upload: (index: number) => void) {
      for (let index = 0; index < count; index++) {
        if (Number.isNaN(start[index])) start[index] = milliseconds
        const fade = Math.fround(Math.max(0, 1 - Math.max(0, milliseconds - start[index]!) / life[index]!))
        const offset = index * 16 + 13
        if (!dirty[index] && values[offset] === fade) continue
        values[offset] = fade
        upload(index)
        dirty[index] = 0
      }
    },
  }
}
export const pools = attachment<RenderOwner, ReturnType<typeof decalPool>>()
export function configureDecals(owner: RenderOwner, requested: number, lighting: string) {
  const size = lighting === 'physical' ? requested : lighting === 'plain' ? 0 : Math.min(16, requested)
  if (!size) pools.delete(owner)
  else if (pools.get(owner)?.size !== size) pools.set(owner, decalPool(size))
}

/**
 * Add a mark, replacing the oldest when the active look's decal pool is full.
 * @param owner - Renderer presenting the marks.
 * @param decal - Surface placement, material and optional lifetime.
 */
export function addDecal3D(owner: RenderOwner, decal: Decal3D): void {
  pools.get(owner)?.add(decal)
}

/**
 * Remove all runtime marks from this renderer.
 * @param owner - Renderer whose marks should be cleared.
 */
export function clearDecals3D(owner: RenderOwner): void {
  pools.get(owner)?.clear()
}
