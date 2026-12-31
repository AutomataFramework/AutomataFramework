import * as core from '@automataframework/core'
import type { Frame } from '../observe.ts'
import { riskPlaces } from '../personas/lookahead.ts'
import type { Player } from '../personas/personas.ts'
import { play, type Branch, type PlayOptions } from '../personas/play.ts'
import { describeReadings } from '../probe.ts'
import type { PlaytestReport } from '../report.ts'
import type { Lab } from '../timeline.ts'
import { frontier, players, type Sample } from './frontier.ts'

type Options = PlayOptions & { forkEvery: number; branchSeconds: number }

function measure<GameState>(lab: Lab<GameState>, options: Options, seed: number, name: Player, branch?: Branch) {
  const ticks = core.ticksFromSeconds(options.seconds)
  const hits = new Set<number>()
  const risks = new Set<number>()
  const approached = new Set<number>()
  const forks = new Set<number>()
  const { round, frames, whole, prior, outcome } = play(lab, options, seed, name, branch, {
    extraTicks: core.ticksFromSeconds(options.branchSeconds),
    onFrame(frame, snapshot, incidents, elapsed) {
      if (incidents) hits.add(frame.tick)
      const places = riskPlaces(lab.probe, snapshot, frame)
      if (places.length || (!lab.probe.risks && incidents)) risks.add(frame.tick)
      if (name !== 'greedy' || elapsed >= ticks || frame.outcome) return false
      const fork = elapsed % options.forkEvery === 0 || places.some((index) => !approached.has(index))
      for (const index of places) approached.add(index)
      if (fork) forks.add(frame.tick)
      return fork
    },
  })
  const first = round.first
  const score = (frame?: Frame) => (lab.probe.reward ? frame?.reward : frame?.progress) ?? 0
  function sample(from = first, until = round.last): Sample {
    const end = frames[until - first - 1]
    const inside = (tick: number) => tick > from && tick <= until
    return {
      persona: name,
      ticks: until - from,
      score: score(end) - score(frames[from - first - 1] ?? prior),
      outcome: end ? end.outcome : outcome,
      incidents: [...hits].filter(inside).length,
      entered: [...risks].some(inside),
    }
  }
  const result = sample(first, whole?.end.tick ?? round.last)
  if (whole) result.play = whole
  return { round, frames, result, sample, forks }
}

export function runRisk<GameState>(lab: Lab<GameState>, options: Options) {
  const { seeds, seconds, players: seats, state, now, budget } = options
  const deadline = now() + budget * 1000
  const whole: Sample[] = []
  const branches: Sample[] = []
  const coverage = { ticksPlayed: 0, seedsFinished: 0, stoppedEarly: false }
  for (const seed of seeds) {
    for (const name of players) {
      const trunk = measure(lab, options, seed, name)
      whole.push(trunk.result)
      coverage.ticksPlayed += trunk.frames.length
      if (name !== 'greedy') continue
      for (const tick of trunk.forks) {
        const until = Math.min(tick + core.ticksFromSeconds(options.branchSeconds), trunk.round.last)
        branches.push(trunk.sample(tick, until))
        for (const other of ['timid', 'novice'] as const) {
          const { result } = measure(lab, options, seed, other, {
            trunk,
            tick,
            ticks: core.ticksFromSeconds(options.branchSeconds),
          })
          branches.push(result)
          coverage.ticksPlayed += result.ticks
        }
      }
    }
    coverage.seedsFinished++
    if (coverage.seedsFinished < seeds.length && now() >= deadline) {
      coverage.stoppedEarly = true
      break
    }
  }
  const readings = describeReadings(lab.probe)
  const measured = readings.reward === 'probe' || readings.progress === 'probe'
  const { risk, findings, evidence } = frontier(whole, branches, measured)
  const report: PlaytestReport = {
    format: 1,
    kind: 'playtestReport',
    ...lab.about,
    run: { seeds, seconds, players: seats, ...(state && { state }) },
    readings,
    results: { risk },
    findings,
    coverage,
  }
  return { report, risk, evidence }
}
