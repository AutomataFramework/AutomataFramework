import * as core from '@automataframework/core'
import { observe, type Frame } from '../observe.ts'
import type { PlaytestSnapshot } from '../probe.ts'
import type { PlaytestReport } from '../report.ts'
import { drainBeats, forkAt, type Lab } from '../timeline.ts'
import type { ActionSet } from './actions.ts'
import { scorer, type History } from './lookahead.ts'
import { persona, type Player } from './personas.ts'

export type PlayOptions = PlaytestReport['run'] & {
  actions: ActionSet
  budget: number
  now: () => number
  initial?: core.Round
}
export type Branch = { trunk: History; tick: number; ticks: number }
type Monitor<GameState> = {
  extraTicks: number
  onFrame(frame: Frame, snapshot: PlaytestSnapshot<GameState>, incidents: number, elapsed: number): boolean
}

export function play<GameState>(
  lab: Lab<GameState>,
  options: PlayOptions,
  seed: number,
  name: Player,
  branch?: Branch,
  monitor?: Monitor<GameState>,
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
  const extraTicks = monitor?.extraTicks ?? 0
  const recording = core.recordRound(current, { every: core.ticksPerSecond, most: ticks + extraTicks })
  let length = ticks
  let whole: core.Play | undefined
  const frames: Frame[] = []
  let incidentCount = 0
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
    if (monitor?.onFrame(frame, after, incidents.length, frames.length))
      length = Math.max(length, frames.length + extraTicks)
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
  return { round, frames, whole, ...(prior && { prior }), outcome: current.outcome, incidentCount }
}
