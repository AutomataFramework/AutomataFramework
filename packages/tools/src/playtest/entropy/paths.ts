import { clamp } from '@automataframework/core'
import type { Run } from './exploits.ts'

const index = (value: number, low: number, high: number) =>
  clamp(Math.floor((16 * (value - low)) / (high - low || 1)), 0, 15)

export function paths(runs: Run[]) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const { points } of runs)
    for (const { x, y } of points) {
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  if (left === Infinity) return {}
  const visited = new Set<number>()
  const winners: Set<number>[] = []
  let total = 0,
    distance = 0,
    pairs = 0,
    campingShare = 0
  let camper: Run | undefined
  for (const run of runs) {
    const cells = new Set<number>()
    const counts = new Map<number, number>()
    for (const { x, y, hazard } of run.points) {
      const cell = index(x, left, right) + 16 * index(y, top, bottom)
      cells.add(cell)
      visited.add(cell)
      if (!hazard || run.outcome === 'lose') continue
      const ticks = (counts.get(cell) ?? 0) + 1
      counts.set(cell, ticks)
      if (ticks / run.points.length > campingShare) {
        campingShare = ticks / run.points.length
        camper = run
      }
    }
    total += cells.size
    if (run.outcome !== 'win' || !cells.size) continue
    for (const other of winners) {
      let common = 0
      for (const cell of cells) if (other.has(cell)) common++
      distance += 1 - common / (cells.size + other.size - common)
      pairs++
    }
    winners.push(cells)
  }
  const coverage = total / runs.length / visited.size
  return { coverage, campingShare, camper, pathDiversity: pairs ? distance / pairs : 0, wins: winners.length }
}
