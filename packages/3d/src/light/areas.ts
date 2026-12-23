import { dot3D, cross3D, type Vector3D } from '@automataframework/core'
import type { LightArea3D, SceneLighting3D } from '../effects/lighting.ts'

function measure({ world, region }: LightArea3D, position3D: Vector3D, depth: boolean) {
  const column = (index: number) => ({ x: world[index]!, y: world[index + 1]!, z: world[index + 2]! })
  const offset = { x: position3D.x - world[12]!, y: position3D.y - world[13]!, z: position3D.z - world[14]! }
  const first = column(0),
    second = column(4),
    third = column(8)
  const normals = [cross3D(second, third), cross3D(third, first), cross3D(first, second)]
  const volume = Math.abs(dot3D(first, normals[0]!))
  if (!volume) return -Infinity
  if (region.shape === 'box') {
    const { x, y, z } = region.size3D
    return Math.min(
      ...normals.map(
        (normal, index) =>
          ((volume * [x, y, z][index]!) / 2 - Math.abs(dot3D(offset, normal))) / Math.sqrt(dot3D(normal, normal)),
      ),
    )
  }
  const localLength =
    Math.sqrt(
      normals.reduce((sum, normal) => {
        const projection = dot3D(offset, normal)
        return sum + projection * projection
      }, 0),
    ) / volume
  const margin = region.radius - localLength
  if (!depth || margin === 0) return margin
  const firstSquared = dot3D(first, first),
    secondSquared = dot3D(second, second),
    thirdSquared = dot3D(third, third)
  const xy = dot3D(first, second),
    xz = dot3D(first, third),
    yz = dot3D(second, third)
  if (!xy && !xz && !yz && firstSquared === secondSquared && firstSquared === thirdSquared)
    return margin * Math.sqrt(firstSquared)

  // For a stretched sphere, minimize |world * point - offset|² with |point| = radius.
  // Bisect the multiplier while the shifted Gram matrix remains positive definite.
  const right = { x: dot3D(first, offset), y: dot3D(second, offset), z: dot3D(third, offset) }
  let lower = margin > 0 ? -Math.min(firstSquared, secondSquared, thirdSquared) : 0
  let upper = margin > 0 ? 0 : Math.sqrt(dot3D(right, right)) / region.radius
  let squared = 0
  for (let step = 0; step < 52; step++) {
    const shift = (lower + upper) / 2
    const rowX = { x: firstSquared + shift, y: xy, z: xz }
    const rowY = { x: xy, y: secondSquared + shift, z: yz }
    const rowZ = { x: xz, y: yz, z: thirdSquared + shift }
    const cofactor = cross3D(rowY, rowZ)
    const determinant = dot3D(rowX, cofactor)
    if (rowX.x <= 0 || rowX.x * rowY.y <= xy * xy || determinant <= 0) {
      lower = shift
      continue
    }
    const point = {
      x: dot3D(cofactor, right) / determinant,
      y: dot3D(cross3D(rowZ, rowX), right) / determinant,
      z: dot3D(cross3D(rowX, rowY), right) / determinant,
    }
    squared = Math.max(squared, dot3D(offset, offset) - dot3D(point, right) - shift * region.radius * region.radius)
    if (dot3D(point, point) > region.radius * region.radius) lower = shift
    else upper = shift
  }
  return Math.sign(margin) * Math.sqrt(squared)
}
export function regionDepth3D(area: LightArea3D, position3D: Vector3D) {
  return measure(area, position3D, true)
}
export function areaAt3D(lighting: SceneLighting3D, position3D: Vector3D) {
  let best: LightArea3D | undefined
  for (const area of lighting.areas) {
    if (measure(area, position3D, false) < 0) continue
    if (!best || area.priority > best.priority || (area.priority === best.priority && area.path < best.path))
      best = area
  }
  return best
}
export function modeAt3D(lighting: SceneLighting3D, position3D: Vector3D) {
  return areaAt3D(lighting, position3D)?.lighting.mode ?? 'retro'
}
