import * as core from '@automataframework/core'
import { observe, type Frame } from '../observe.ts'
import type { PlaytestProbe, PlaytestSnapshot } from '../probe.ts'
import { drainBeats, forkAt, type Lab, type Timeline } from '../timeline.ts'

export type Lookahead = {
  progress: number
  reward: number
  vitality: number
  incidents: number
  won: boolean
  fatal: number
  atRisk: boolean
}

// Risks are points. Use the nearest hazard's radius as reach, or require contact without a hazard.
export function riskPlaces<GameState>(
  probe: PlaytestProbe<GameState>,
  snapshot: PlaytestSnapshot<GameState>,
  frame: Frame,
) {
  const position = frame.place?.position2D
  if (!position || !probe.risks) return []
  const hazards = probe.hazards?.(snapshot) ?? []
  return probe.risks(snapshot).flatMap(({ position2D }, index) => {
    const distance = (hazard: (typeof hazards)[number]) => core.distance2D(hazard.position2D, position2D)
    const nearest = hazards.toSorted((left, right) => distance(left) - distance(right))[0]
    return core.distance2D(position2D, position) <= (nearest?.radius ?? 0) ? [index] : []
  })
}

export type History = Pick<Timeline, 'round' | 'frames'> & { prior?: Frame }

export function scorer<GameState>(lab: Lab<GameState>, history: History, tick: number) {
  const { scout, scoutGame, probe } = lab
  const { state } = forkAt(lab, history, tick)
  const origin = core.recordRound(state).finish(state)
  const previous = history.frames[tick - history.round.first - 1] ?? history.prior
  return (candidate: core.PlayerInput, ticks: number): Lookahead => {
    let current = core.seekRound(scoutGame, origin, tick, scout)
    let frame = previous
    let incidents = 0
    let fatal = 0
    const inputs = [candidate]
    try {
      for (let index = 0; index < ticks && !current.outcome; index++) {
        const before = structuredClone(core.serialize(current))
        current = core.step(scoutGame, current, inputs)
        const observed = observe(scout, probe, before, core.serialize(current), inputs, frame)
        frame = observed.frame
        if (observed.incidents.length) incidents++
        if (observed.incidents.some(({ kind }) => kind !== 'hit')) fatal++
      }
      if (!frame) throw Error('A forecast needs at least one playable tick.')
      const { progress, reward, vitality, outcome } = frame
      const atRisk = riskPlaces(probe, core.serialize(current), frame).length > 0
      return { progress, reward, vitality, incidents, won: outcome === 'win', fatal, atRisk }
    } finally {
      drainBeats(scout)
    }
  }
}
