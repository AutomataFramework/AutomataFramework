import * as core from '@automataframework/core'
import type { Incident } from '../observe.ts'
import type { ActionSet } from '../personas/actions.ts'
import { scorer } from '../personas/lookahead.ts'
import { persona } from '../personas/personas.ts'
import { describeReadings } from '../probe.ts'
import type { Finding, PlaytestReport } from '../report.ts'
import { type Lab, type Timeline, playOf, runTimeline } from '../timeline.ts'
import { escape, type Escape } from './escape.ts'
import { inputEaten, type InputProof } from './input-eaten.ts'
import { telegraph, windowTicks, type Explain, type Proof, type Telegraph } from './telegraph.ts'

export type { Proof } from './telegraph.ts'
export type IncidentReport = Incident & { telegraph: Telegraph; escape: Escape; input: InputProof }
export type FairnessResult = { incidents: IncidentReport[]; cheapRate: number }
type Options = PlaytestReport['run'] & {
  actions: ActionSet
  budget: number
  now: () => number
  initial?: core.Round
  play?: core.Play
  tick?: number
}

function recorded<GameState>(lab: Lab<GameState>, play: core.Play, initial?: core.Round) {
  const { runs, end, seed, players, owned, here, episode, plus, carried } = play
  if (play.game && play.game !== lab.about.game) throw Error('This play belongs to another game.')
  if (play.edits?.length) throw Error('Record a play without live content edits.')
  const start = {
    seed,
    players,
    ...(owned && { owned }),
    ...(here && { here }),
    ...(episode && { episode }),
    ...(plus && { plus }),
    ...(carried !== undefined && { carried }),
  }
  let index = 0
  let remaining = 0
  const ticks = end.tick - (initial?.first ?? 0)
  const timeline = runTimeline(lab, { ...start, ticks, ...(initial && { initial }) }, () => {
    if (!remaining) remaining = runs[index++]![0]
    remaining--
    return runs[index - 1]![1]
  })
  if (timeline.round.last !== end.tick || timeline.round.end?.hash !== end.hash)
    throw Error('The play no longer reaches its recorded end.')
  return timeline
}

export function runFairness<GameState>(lab: Lab<GameState>, options: Options) {
  const { seconds, players, state, initial, play, actions, budget, now } = options
  const seeds = play ? [play.seed] : options.seeds
  const deadline = now() + budget * 1000
  const coverage = { ticksPlayed: 0, seedsFinished: 0, stoppedEarly: false }
  const incidents: IncidentReport[] = []
  const findings: Finding[] = []
  const evidence = new Map<Finding, core.Play>()
  const buttons = actions.buttons.filter((id) => lab.probe.evasive?.includes(id) ?? true)
  let cheap = 0

  function inspect(timeline: Timeline, name?: 'greedy' | 'novice') {
    coverage.ticksPlayed += timeline.frames.length
    let previous: IncidentReport | undefined
    for (const incident of timeline.incidents) {
      const { tick, player } = incident
      if (options.tick !== undefined && options.tick !== tick) continue
      // Death and loss on the same frame share the same counterfactuals.
      if (previous?.tick !== tick || previous.player !== player) {
        let recording: core.Play | undefined
        const explain: Explain = (id, level, fix, facts) => {
          const finding: Finding = {
            id,
            test: 'fairness',
            level,
            fix,
            seed: timeline.start.seed,
            tick: Math.max(timeline.round.first, tick - windowTicks),
            ...(name && { persona: name }),
            evidence: { incidentTick: tick, ...facts },
          }
          findings.push(finding)
          recording ??= playOf(timeline, tick)
          evidence.set(finding, recording)
        }
        const { warning, hazard } = telegraph(lab, timeline, incident, explain)
        const route = escape(lab, timeline, tick, { ...actions, buttons }, warning.ticks, explain)
        const input = inputEaten(lab, timeline, incident, buttons, hazard, explain)
        previous = { ...incident, telegraph: warning, escape: route, input }
      }
      incidents.push({ ...previous, ...incident })
      if ([previous.telegraph, previous.escape, previous.input].some((item) => item.proof === 'violated')) cheap++
    }
  }

  for (const seed of seeds) {
    if (play) inspect(recorded(lab, play, initial))
    else {
      for (const name of ['greedy', 'novice'] as const) {
        const next = persona(name, seed, actions)
        const start = { seed, players, ticks: core.ticksFromSeconds(seconds), ...(initial && { initial }) }
        const first = initial?.first ?? 0
        inspect(
          runTimeline(lab, start, ({ tick }, history) => [
            next(tick - first, (lag) => scorer(lab, history(), core.clamp(tick - lag, first, tick))),
          ]),
          name,
        )
      }
    }
    coverage.seedsFinished++
    if (coverage.seedsFinished < seeds.length && now() >= deadline) {
      coverage.stoppedEarly = true
      break
    }
  }
  const cheapRate = incidents.length ? cheap / incidents.length : 0
  if (cheapRate > 0.25) {
    const example = findings.find((item) => item.level !== 'note')!
    const aggregate: Finding = {
      ...example,
      id: 'mostly-cheap-deaths',
      level: 'fail',
      evidence: { ...example.evidence, cheapRate, cheap, incidents: incidents.length },
      fix: 'Address the repeated warning, escape or input failures.',
    }
    findings.push(aggregate)
    evidence.set(aggregate, evidence.get(example)!)
  }
  const fairness: FairnessResult = { incidents, cheapRate }
  const report: PlaytestReport = {
    format: 1,
    kind: 'playtestReport',
    ...lab.about,
    run: {
      seeds,
      seconds: play ? core.secondsFromTicks(coverage.ticksPlayed) : seconds,
      players: play?.players ?? players,
      ...(state && { state }),
    },
    readings: describeReadings(lab.probe),
    results: { fairness },
    findings,
    coverage,
  }
  return { report, fairness, evidence }
}

export function fairnessTable({ incidents, cheapRate }: FairnessResult) {
  const checks = ['telegraph', 'escape', 'input'] as const
  return [
    '',
    '## Fairness',
    '',
    `${incidents.length} incidents, ${(100 * cheapRate).toFixed(1)}% with a violation.`,
    '',
    '| Check | Proven | Violated | Unproven |',
    '| --- | --- | --- | --- |',
    ...checks.map((check) => {
      const total = (proof: Proof) =>
        incidents.filter((incident: IncidentReport) => incident[check].proof === proof).length
      return `| ${check} | ${total('proven')} | ${total('violated')} | ${total('unproven')} |`
    }),
    '',
  ].join('\n')
}
