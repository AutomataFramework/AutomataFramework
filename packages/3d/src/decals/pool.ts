import { cosine, sine, type Vector3D } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { Vector3 } from 'three/webgpu'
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
  const normal = new Vector3(),
    right = new Vector3(),
    up = new Vector3()
  let cursor = 0,
    count = 0
  function axis(offset: number, vector: Vector3, point: Vector3D) {
    vector.toArray(values, offset)
    values[offset + 3] = -vector.dot(point)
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
      normal.copy(normal3D)
      if (!(decal.size > 0 && normal.lengthSq() > 0 && (decal.life === undefined || decal.life > 0))) return
      normal.normalize()
      if (Math.abs(normal.y) < 0.99) right.set(0, 1, 0)
      else right.set(0, 0, -1)
      right.cross(normal).normalize()
      up.crossVectors(normal, right)
      const angle = (turn * Math.PI) / 180
      right.multiplyScalar(cosine(angle)).addScaledVector(up, sine(angle)).normalize()
      up.crossVectors(normal, right)
      const offset = cursor * 16,
        scale = 1 / decal.size
      axis(offset, right.multiplyScalar(scale), position3D)
      axis(offset + 4, up.multiplyScalar(scale), position3D)
      axis(offset + 8, normal.multiplyScalar(scale), position3D)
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
