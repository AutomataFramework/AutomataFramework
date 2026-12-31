import * as core from '@automataframework/core'
import { observe, type Frame } from '../observe.ts'
import type { ActionSet } from '../personas/actions.ts'
import { riskPlaces, scorer, type History } from '../personas/lookahead.ts'
import { persona, type Player } from '../personas/personas.ts'
import { describeReadings } from '../probe.ts'
import type { PlaytestReport } from '../report.ts'
import { drainBeats, forkAt, type Lab } from '../timeline.ts'
import { frontier, players, type Sample } from './frontier.ts'

export type PlayOptions = PlaytestReport['run'] & {
  actions: ActionSet
  budget: number
  now: () => number
  initial?: core.Round
}
type Options = PlayOptions & { forkEvery: number; branchSeconds: number }
type Branch = { trunk: History; tick: number; ticks: number }

export function play<GameState>(
  lab: Lab<GameState>,
  options: PlayOptions | Options,
  seed: number,
  name: Player,
  branch?: Branch,
) {
  const { initial, actions } = options
  const start = { seed, players: options.players }
  const host = branch ? lab.scout : lab.main
  const game = branch ? lab.scoutGame : lab.game
  let current = branch
    ? forkAt(lab, branch.trunk, branch.tick).state
    : initial
      ? core.seekRound(game, initial, initial.first, host)
      : core.newState(game, start, host)
  if (!branch) core.newState(lab.scoutGame, start, lab.scout)
  drainBeats(host)
  const first = current.tick
  const ticks = branch?.ticks ?? core.ticksFromSeconds(options.seconds)
  const branchTicks = 'branchSeconds' in options ? core.ticksFromSeconds(options.branchSeconds) : 0
  const recording = core.recordRound(current, { every: core.ticksPerSecond, most: ticks + branchTicks })
  let length = ticks
  let whole: core.Play | undefined
  const frames: Frame[] = []
  let incidentCount = 0
  const hits = new Set<number>()
  const risks = new Set<number>()
  const approached = new Set<number>()
  const forks = new Set<number>()
  const next = persona(name, seed, actions)
  const prior = branch?.trunk.frames[first - branch.trunk.round.first - 1]
  for (let elapsed = 0; elapsed < length && !current.outcome; elapsed++) {
    let decision: History | undefined
    const inputs = [
      next(elapsed, (lag) => {
        decision = { round: recording.finish(current), frames, ...(prior && { prior }) }
        const tick = first + elapsed - lag
        const seen = branch && tick < first ? branch.trunk : decision
        return scorer(lab, seen, Math.max(seen.round.first, tick))
      }),
    ]
    if (branch && decision) current = forkAt(lab, decision, first + elapsed).state
    const before = structuredClone(core.serialize(current))
    recording.note(inputs)
    current = core.step(game, current, inputs)
    recording.stepped(current, core.takeCheckpoint(core.simulationOf(host)))
    const after = core.serialize(current)
    const { frame, incidents } = observe(host, lab.probe, before, after, inputs, frames.at(-1) ?? prior)
    frames.push(frame)
    incidentCount += incidents.length
    if (incidents.length) hits.add(frame.tick)
    const places = 'forkEvery' in options ? riskPlaces(lab.probe, after, frame) : []
    if (places.length || (!lab.probe.risks && incidents.length)) risks.add(frame.tick)
    if ('forkEvery' in options && name === 'greedy' && frames.length < ticks && !frame.outcome) {
      if (frames.length % options.forkEvery === 0 || places.some((index) => !approached.has(index))) {
        forks.add(frame.tick)
        length = Math.max(length, frames.length + branchTicks)
      }
      for (const index of places) approached.add(index)
    }
    // A late fork can need more trunk ticks than the whole run. Freeze its evidence at the requested end.
    if (!branch && !whole && (frames.length === ticks || frame.outcome)) {
      const recorded = recording.finish(current)
      whole = {
        format: 1,
        id: 'play-' + seed,
        ...lab.about,
        ...start,
        runs: recorded.parts.flatMap((part) => part.runs),
        end: recorded.end!,
      }
    }
  }
  const round = recording.finish(current)
  const score = (frame?: Frame) => (lab.probe.reward ? frame?.reward : frame?.progress) ?? 0
  function sample(from = first, until = round.last): Sample {
    const end = frames[until - first - 1]
    const inside = (tick: number) => tick > from && tick <= until
    return {
      persona: name,
      ticks: until - from,
      score: score(end) - score(frames[from - first - 1] ?? prior),
      outcome: end ? end.outcome : current.outcome,
      incidents: [...hits].filter(inside).length,
      entered: [...risks].some(inside),
    }
  }
  const result = sample(first, whole?.end.tick ?? round.last)
  if (whole) result.play = whole
  return { round, frames, result, sample, forks, incidentCount }
}

export function runRisk<GameState>(lab: Lab<GameState>, options: Options) {
  const { seeds, seconds, players: seats, state, now, budget } = options
  const deadline = now() + budget * 1000
  const whole: Sample[] = []
  const branches: Sample[] = []
  const coverage = { ticksPlayed: 0, seedsFinished: 0, stoppedEarly: false }
  for (const seed of seeds) {
    for (const name of players) {
      const trunk = play(lab, options, seed, name)
      whole.push(trunk.result)
      coverage.ticksPlayed += trunk.frames.length
      if (name !== 'greedy') continue
      for (const tick of trunk.forks) {
        const until = Math.min(tick + core.ticksFromSeconds(options.branchSeconds), trunk.round.last)
        branches.push(trunk.sample(tick, until))
        for (const other of ['timid', 'novice'] as const) {
          const { result } = play(lab, options, seed, other, {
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
