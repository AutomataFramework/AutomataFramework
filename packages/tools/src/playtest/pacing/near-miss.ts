import type { Frame } from '../observe.ts'

export function nearMiss(frames: Frame[]) {
  const low = frames.findIndex((frame) => frame.vitality < 0.2)
  const comeback = low >= 0 && frames.slice(low + 1).some((frame) => frame.vitality >= 0.5 || frame.outcome === 'win')
  const last = frames.at(-1)
  const nearVictoryLoss = last?.outcome === 'lose' && last.progress >= 0.85
  return { comeback, nearVictoryLoss }
}

export function rates(runs: ReturnType<typeof nearMiss>[]) {
  if (runs.length === 0) return { nearMissRate: 0, comebackRate: 0, nearVictoryLossRate: 0 }
  return {
    nearMissRate: runs.filter((run) => run.comeback || run.nearVictoryLoss).length / runs.length,
    comebackRate: runs.filter((run) => run.comeback).length / runs.length,
    nearVictoryLossRate: runs.filter((run) => run.nearVictoryLoss).length / runs.length,
  }
}
