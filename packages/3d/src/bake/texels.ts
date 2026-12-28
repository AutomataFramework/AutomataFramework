import { clamp } from '@automataframework/core'
import type { readPng } from './read.ts'
import { clampToEdge, mirroredRepeat } from '../glb/constants.ts'

export function pixel(value: number, size: number, mode: number) {
  const tile = Math.floor(value)
  const fraction = value - tile
  const wrapped = mode === clampToEdge ? value : mode === mirroredRepeat && tile % 2 !== 0 ? 1 - fraction : fraction
  return wrapped < 0 ? 0 : wrapped >= 1 ? size - 1 : Math.floor(wrapped * size)
}
function bounds(values: number[], size: number) {
  const low = values.reduce((a, b) => (a < b ? a : b))
  const high = values.reduce((a, b) => (a > b ? a : b))
  return [clamp(Math.floor(low), 0, size), clamp(high, 0, size)] as const
}

// Invert the UV triangle at texel centres to retain the exact skin binding of painted details.
export function* eyeTexels(mesh: { coordinates: number[] }, corners: number[], width: number, height: number) {
  const uv = (axis: number, size: number) =>
    corners.map((i) => mesh.coordinates[2 * i + axis]! * size) as [number, number, number]
  const xs = uv(0, width),
    ys = uv(1, height)
  const [x, b, c] = xs,
    [y, e, f] = ys
  const determinant = (b - x) * (f - y) - (c - x) * (e - y)
  if (!determinant) return
  const [left, right] = bounds(xs, width),
    [top, bottom] = bounds(ys, height)
  for (let row = top; row < bottom; row++) {
    for (let col = left; col < right; col++) {
      const dx = col + 0.5 - x,
        dy = row + 0.5 - y
      const u = (dx * (f - y) - dy * (c - x)) / determinant,
        v = (dy * (b - x) - dx * (e - y)) / determinant
      if (u >= 0 && v >= 0 && u + v <= 1) yield { shares: [1 - (u + v), u, v], offset: 3 * (row * width + col) }
    }
  }
}

// The atlas repeats four edge texels. Stay within that gutter and the current scanline.
export function clothTexel({ rgb, width, height }: ReturnType<typeof readPng>, offset: number, axis: number) {
  const x = (offset / 3) % width,
    y = Math.floor(offset / 3 / width)
  const sample = (u: number, v: number) => rgb[3 * (clamp(u, 0, width - 1) + width * clamp(v, 0, height - 1)) + axis]!
  const taps = [sample(x - 2, y), sample(x + 2, y), sample(x, y - 2), sample(x, y + 2)]
  return (rgb[offset + axis]! + 2 * taps.reduce((a, b) => (a > b ? a : b))) / 3
}

// Convert the four painted texels around a packed piece to metres at this triangle.
export function gutterWidth(
  mesh: { positions: number[]; coordinates: number[] },
  corners: number[],
  width: number,
  height: number,
) {
  let shortest = Infinity
  for (const [i, first] of corners.entries()) {
    const second = corners[(i + 1) % 3]!
    const delta = (axis: number) => mesh.positions[first * 3 + axis]! - mesh.positions[second * 3 + axis]!
    const u = width * (mesh.coordinates[first * 2]! - mesh.coordinates[second * 2]!)
    const v = height * (mesh.coordinates[first * 2 + 1]! - mesh.coordinates[second * 2 + 1]!)
    const ratio = (delta(0) ** 2 + delta(1) ** 2 + delta(2) ** 2) / (u * u + v * v)
    if (ratio < shortest) shortest = ratio
  }
  return shortest === Infinity ? 0 : 4 * Math.sqrt(shortest)
}
