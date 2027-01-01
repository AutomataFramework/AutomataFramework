import { distance3D, type Vector3D } from '@automataframework/core'
import { invert3D } from '../geometry/matrix.ts'
import type { ResolvedScene } from '../scene/resolve.ts'
import type { FogVolume } from '../scene/volumes/fog.ts'

const byId = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0)

export const rowFloats = 20
export const rowBytes = rowFloats * Float32Array.BYTES_PER_ELEMENT
export const maxBytes = 16 * rowBytes
const codes = { box: 0, sphere: 1, cone: 2 }

export function packVolumes(scene: ResolvedScene | undefined, eye: Vector3D, limit: number, froxel: boolean) {
  const active = (scene?.objects ?? []).flatMap(({ id, visible, components, world }) => {
    const volume = components?.fogVolume3D as FogVolume | undefined
    if (!visible || !volume) return []
    const matrix = scene?.currentWorld?.(id) ?? world
    const inverse = invert3D(matrix)
    const {
      shape,
      size3D: { x, y, z },
    } = volume
    const sizes = [x, shape === 'sphere' ? x : y, shape === 'box' ? z : x]
    if (!inverse || sizes.some((extent) => extent <= 0)) return []
    const centre = shape === 'cone' ? -y / 2 : 0
    const coordinate = (axis: number) => matrix[12 + axis]! + centre * matrix[4 + axis]!
    const distance = distance3D(eye, { x: coordinate(0), y: coordinate(1), z: coordinate(2) })
    return [{ id, inverse, sizes, volume, distance }]
  })
  active.sort((a, b) => a.distance - b.distance || byId(a.id, b.id))
  const dropped = active
    .splice(Math.min(limit, froxel ? 16 : 4))
    .toReversed()
    .map(({ id }) => id)
  active.sort((a, b) => (a.volume.priority ?? 0) - (b.volume.priority ?? 0) || byId(a.id, b.id))
  const rows = new Float32Array(active.length * rowFloats)
  for (const [index, { inverse, sizes, volume }] of active.entries()) {
    const start = index * rowFloats
    for (let axis = 0; axis < 3; axis++)
      for (let column = 0; column < 4; column++)
        rows[start + 4 * axis + column] = inverse[axis + 4 * column]! / sizes[axis]!
    const { colour, density, edge = 0.25, shape, blend } = volume
    rows.set(
      [...(colour ?? [0, 0, 0]), density, codes[shape], edge, Number(blend === 'replace'), Number(!colour)],
      start + 12,
    )
  }
  return { rows, dropped, count: active.length }
}
