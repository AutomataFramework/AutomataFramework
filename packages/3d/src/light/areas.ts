import { dot, cross, type Vector3D } from '@automataframework/core'
import type { LightArea, SceneLighting } from '../effects/lighting.ts'

function measure({ world, region }: LightArea, position3D: Vector3D, depth: boolean) {
  const column = (index: number) => ({ x: world[index]!, y: world[index + 1]!, z: world[index + 2]! })
  const offset = { x: position3D.x - world[12]!, y: position3D.y - world[13]!, z: position3D.z - world[14]! }
  const first = column(0),
    second = column(4),
    third = column(8)
  const normals = [cross(second, third), cross(third, first), cross(first, second)]
  const volume = Math.abs(dot(first, normals[0]!))
  if (!volume) return -Infinity
  if (region.shape === 'box') {
    const { x, y, z } = region.size3D
    return Math.min(
      ...normals.map(
        (normal, index) =>
          ((volume * [x, y, z][index]!) / 2 - Math.abs(dot(offset, normal))) / Math.sqrt(dot(normal, normal)),
      ),
    )
  }
  const localLength =
    Math.sqrt(
      normals.reduce((sum, normal) => {
        const projection = dot(offset, normal)
        return sum + projection * projection
      }, 0),
    ) / volume
  const margin = region.radius - localLength
  if (!depth || margin === 0) return margin
  const firstSquared = dot(first, first),
    secondSquared = dot(second, second),
    thirdSquared = dot(third, third)
  const xy = dot(first, second),
    xz = dot(first, third),
    yz = dot(second, third)
  if (!xy && !xz && !yz && firstSquared === secondSquared && firstSquared === thirdSquared)
    return margin * Math.sqrt(firstSquared)

  // For a stretched sphere, minimize |world * point - offset|² with |point| = radius.
  // Bisect the multiplier while the shifted Gram matrix remains positive definite.
  const right = { x: dot(first, offset), y: dot(second, offset), z: dot(third, offset) }
  let lower = margin > 0 ? -Math.min(firstSquared, secondSquared, thirdSquared) : 0
  let upper = margin > 0 ? 0 : Math.sqrt(dot(right, right)) / region.radius
  let squared = 0
  for (let step = 0; step < 52; step++) {
    const shift = (lower + upper) / 2
    const rowX = { x: firstSquared + shift, y: xy, z: xz }
    const rowY = { x: xy, y: secondSquared + shift, z: yz }
    const rowZ = { x: xz, y: yz, z: thirdSquared + shift }
    const cofactor = cross(rowY, rowZ)
    const determinant = dot(rowX, cofactor)
    if (rowX.x <= 0 || rowX.x * rowY.y <= xy * xy || determinant <= 0) {
      lower = shift
      continue
    }
    const point = {
      x: dot(cofactor, right) / determinant,
      y: dot(cross(rowZ, rowX), right) / determinant,
      z: dot(cross(rowX, rowY), right) / determinant,
    }
    squared = Math.max(squared, dot(offset, offset) - dot(point, right) - shift * region.radius * region.radius)
    if (dot(point, point) > region.radius * region.radius) lower = shift
    else upper = shift
  }
  return Math.sign(margin) * Math.sqrt(squared)
}
/**
 * Measures how far a point lies inside a lighting region.
 * @param area - Region to measure.
 * @param position3D - World point to test.
 */
export function regionDepth(area: LightArea, position3D: Vector3D) {
  return measure(area, position3D, true)
}
/**
 * Finds the lighting region active at a point.
 * @param lighting - Scene lighting regions.
 * @param position3D - World position to test.
 */
export function areaAt(lighting: SceneLighting, position3D: Vector3D) {
  let best: LightArea | undefined
  for (const area of lighting.areas) {
    if (measure(area, position3D, false) < 0) continue
    if (!best || area.priority > best.priority || (area.priority === best.priority && area.path < best.path))
      best = area
  }
  return best
}
/**
 * Returns the region's lighting mode or retro lighting outside all regions.
 * @param lighting - Scene lighting regions.
 * @param position3D - World position to test.
 */
export function modeAt(lighting: SceneLighting, position3D: Vector3D) {
  return areaAt(lighting, position3D)?.lighting.mode ?? 'retro'
}
