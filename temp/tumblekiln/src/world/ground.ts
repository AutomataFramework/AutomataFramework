// The shape of the country: where the ridge's top is, and the terraced hills behind it. All in path space.
import { clamp } from '@automataframework/core'
import { type Path, courseEnd, paths } from '../course.ts'
import { smooth } from './paint.ts'

/** Smooth noise from -1 to 1. */
export function noise(x: number, y: number, seed: number) {
  const toss = (column: number, row: number) => {
    const wave = Math.sin(column * 127.1 + row * 311.7 + seed * 74.7) * 43758.5453
    return (wave - Math.floor(wave)) * 2 - 1
  }
  const [column, row] = [Math.floor(x), Math.floor(y)]
  const [across, up] = [x - column, y - row].map((share) => share * share * (3 - 2 * share)) as [number, number]
  const low = toss(column, row) + (toss(column + 1, row) - toss(column, row)) * across
  const high = toss(column, row + 1) + (toss(column + 1, row + 1) - toss(column, row + 1)) * across
  return low + (high - low) * up
}

/** A stretch of solid ridge from one x to another. Loops stand on it and corkscrews leave a gorge in it. */
export type Block = { path: Path; from: number; to: number; heights: Float32Array }
const cell = 0.5
function blockOf(path: Path, from: number, to: number): Block {
  const spots = path.nodes
    .filter(({ s }) => !path.loops.some((loop) => s > loop.from && s < loop.to))
    .map(({ at }) => at)
  let next = 1
  const heights = Float32Array.from({ length: Math.ceil((to - from) / cell) + 1 }, (_, index) => {
    const x = Math.min(from + index * cell, to)
    while (next < spots.length - 1 && spots[next]!.x < x) next++
    const [a, b] = [spots[next - 1]!, spots[next]!]
    return a.y + (b.y - a.y) * clamp((x - a.x) / Math.max(b.x - a.x, 0.001))
  })
  return { path, from, to, heights }
}
const firstOf = ({ nodes }: Path) => nodes[0]!.at
const lastOf = ({ nodes }: Path) => nodes.at(-1)!.at
export const blocks: readonly Block[] = paths
  .filter(({ kind }) => kind === 'ridge')
  .flatMap((path) => {
    const cuts = path.twists.flatMap(({ x, long }) => [x + 1.5, x + long - 1.5])
    const edges = [firstOf(path).x, ...cuts, lastOf(path).x]
    // The course does not end where the rules do.
    if (path.name === 'orchard') edges[0]! -= 60
    if (path.name === 'kiln yard') edges[edges.length - 1]! += 70
    return Array.from({ length: edges.length / 2 }, (_, index) =>
      blockOf(path, edges[index * 2]!, edges[index * 2 + 1]!),
    )
  })
export function topAt({ from, heights }: Block, x: number) {
  const place = clamp((x - from) / cell, 0, heights.length - 1.001)
  const index = Math.floor(place)
  return heights[index]! + (heights[index + 1]! - heights[index]!) * (place - index)
}
export const blockAt = (x: number) => blocks.find((block) => x >= block.from && x <= block.to)

const farFrom = -400
const farTo = courseEnd + 400
/** The ridge's height with its hills smoothed away. */
const broad = (() => {
  const raw = Array.from({ length: Math.ceil((farTo - farFrom) / 10) + 1 }, (_, index) => {
    const x = farFrom + index * 10
    const near = blocks.reduce(
      (best, block) => {
        const gap = Math.max(block.from - x, x - block.to, 0)
        return gap < best.gap ? { gap, block } : best
      },
      { gap: Infinity, block: blocks[0]! },
    ).block
    return topAt(near, clamp(x, near.from, near.to))
  })
  return raw.map((_, index) => {
    let sum = 0
    for (let side = -7; side <= 7; side++) sum += raw[clamp(index + side, 0, raw.length - 1)]!
    return sum / 15
  })
})()
function broadAt(x: number) {
  const place = clamp((x - farFrom) / 10, 0, broad.length - 1.001)
  const index = Math.floor(place)
  return broad[index]! + (broad[index + 1]! - broad[index]!) * (place - index)
}

export const seaHeight = -168
const bankBack = -11
export const hillsFront = -24
export const hillsBack = -270
const step = 2.6
/** The hills' height `z` metres behind the path. Steps make terraces. */
export function hillAt(x: number, z: number) {
  const back = clamp((hillsFront - z) / (hillsFront - hillsBack))
  const swell = noise(x / 92 + 3, z / 70, 5) * 13 + noise(x / 38, z / 34, 9) * 4.5
  const dip = -13 + smooth(0.04, 0.4, back) * 15
  const raw = swell * smooth(0, 0.25, back) + dip
  const level = Math.floor(raw / step)
  const share = raw / step - level
  const stepped = (level + smooth(0.72, 1, share)) * step
  const near = broadAt(x) + stepped
  return near + (seaHeight - 12 - near) * smooth(0.34, 0.9, back)
}
/** Grassy ground from the path back to the first hills. */
export function bankAt(block: Block, x: number, z: number) {
  const top = topAt(block, x)
  if (z > -3.5) return top
  const lump = noise(x / 9, z / 6, 21) * 0.5 * smooth(-3.5, -8, z)
  const foot = hillAt(x, hillsFront)
  return top + lump + (foot - top) * smooth(bankBack + 2, hillsFront, z)
}
