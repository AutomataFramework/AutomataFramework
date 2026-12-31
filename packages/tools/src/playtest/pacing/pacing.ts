import { ticksFromSeconds, type Play } from '@automataframework/core'
import { play as playPersona, type PlayOptions } from '../personas/play.ts'
import { describeReadings } from '../probe.ts'
import type { Finding, PlaytestReport } from '../report.ts'
import type { Lab } from '../timeline.ts'
import { heartbeat, median, stretches, type Window } from './heartbeat.ts'
import { nearMiss, rates } from './near-miss.ts'
import { snowball, type Snowball } from './snowball.ts'

export type PacingResult = {
  windows: Window[]
  deadAir: { startTick: number; seconds: number }[]
  longestWithoutBreatherSeconds: number
  medianResponseTicks: number | null
  unansweredInputShare: number
  nearMissRate: number
  comebackRate: number
  nearVictoryLossRate: number
  snowball: Snowball[]
}

type Example = { persona: 'greedy' | 'novice'; play: Play }

export function runPacing<GameState>(lab: Lab<GameState>, options: PlayOptions) {
  const { seeds, players, state, now, budget } = options
  const deadline = now() + budget * 1000
  const readings = describeReadings(lab.probe)
  const coverage = { ticksPlayed: 0, seedsFinished: 0, stoppedEarly: false }
  const findings: Finding[] = []
  const evidence = new Map<Finding, Play>()
  function add(
    id: string,
    level: Finding['level'],
    example: Example,
    values: Finding['evidence'],
    fix: string,
    tick = example.play.end.tick,
  ) {
    if (findings.some((item) => item.id === id && item.level === level)) return
    const { persona, play } = example
    const finding: Finding = { test: 'pacing', id, level, seed: play.seed, tick, persona, evidence: values, fix }
    findings.push(finding)
    evidence.set(finding, play)
  }

  const windows: Window[] = []
  const marks = new Map<Window, string>()
  const deadAir: PacingResult['deadAir'] = []
  const responses: number[] = []
  const runs: ReturnType<typeof nearMiss>[] = []
  const forks: Snowball[] = []
  const durations: number[] = []
  let longestWithoutBreatherSeconds = 0
  let inputs = 0
  let unanswered = 0
  let losses = 0
  let proven = readings.vitality === 'probe'
  let first: Example | undefined
  let slow: Example | undefined
  let ignored: Example | undefined
  let stuck: Example | undefined
  let close: Example | undefined

  function recordRun(seed: number, persona: Example['persona']) {
    const trunk = playPersona(lab, options, seed, persona)
    const example = { persona, play: trunk.whole! }
    first ??= example
    coverage.ticksPlayed += trunk.frames.length
    if (trunk.incidentCount >= 3) proven = true
    const miss = nearMiss(trunk.frames)
    runs.push(miss)
    if (miss.comeback || miss.nearVictoryLoss) close ??= example
    const pulse = heartbeat(trunk.frames)
    windows.push(...pulse.windows)
    responses.push(...pulse.responses)
    inputs += pulse.inputs
    unanswered += pulse.unanswered
    if (pulse.unanswered) ignored ??= example
    if (pulse.responses.some((delay) => delay > 12)) slow ??= example
    const stretchesOfPlay = stretches(pulse.windows, marks)
    longestWithoutBreatherSeconds = Math.max(longestWithoutBreatherSeconds, stretchesOfPlay.longest)
    for (const { startTick, seconds, active } of stretchesOfPlay.deadAir) {
      deadAir.push({ startTick, seconds })
      add(
        'dead-air',
        active ? 'fail' : 'warn',
        example,
        { seconds, active },
        'Give players a goal or feedback during quiet stretches.',
        startTick,
      )
    }
    if (stretchesOfPlay.relentless)
      add(
        'no-breather',
        'warn',
        example,
        { seconds: stretchesOfPlay.longest },
        'Give players three quiet seconds between intense stretches.',
      )
    if (trunk.outcome !== 'lose') return
    losses++
    const branch = snowball(lab, options, trunk, seed)
    if (!branch) return
    coverage.ticksPlayed += branch.ticksPlayed
    forks.push(branch.result)
    durations.push(branch.duration)
    if (!branch.result.recovered) stuck ??= example
  }

  for (const seed of seeds) {
    recordRun(seed, 'greedy')
    recordRun(seed, 'novice')
    coverage.seedsFinished++
    if (coverage.seedsFinished < seeds.length && now() >= deadline) {
      coverage.stoppedEarly = true
      break
    }
  }

  const medianResponseTicks = median(responses)
  const unansweredInputShare = inputs ? unanswered / inputs : 0
  const pacing: PacingResult = {
    windows,
    deadAir,
    longestWithoutBreatherSeconds,
    medianResponseTicks,
    unansweredInputShare,
    ...rates(runs),
    snowball: forks,
  }
  if (slow && medianResponseTicks !== null && medianResponseTicks > 12)
    add('slow-feedback', 'warn', slow, { medianResponseTicks }, 'Acknowledge actions within twelve ticks.')
  if (ignored && unansweredInputShare > 0.2)
    add(
      'unanswered-input',
      'fail',
      ignored,
      { unansweredInputShare },
      'Show a response within thirty ticks of each input.',
    )
  const { nearMissRate } = pacing
  if (!proven)
    add(
      'unproven',
      'note',
      first!,
      { vitality: readings.vitality },
      'Provide a vitality probe to measure close calls and recovery.',
    )
  else {
    if (runs.length >= 10 && nearMissRate < 0.05)
      add('no-drama', 'warn', first!, { nearMissRate }, 'Give players a chance to recover from a close call.')
    if (close && nearMissRate > 0.6)
      add('always-on-the-edge', 'warn', close, { nearMissRate }, 'Let some runs finish comfortably.')
    const medianTicks = median(durations)
    const trapped = forks.filter((fork) => !fork.recovered).length
    if (stuck && trapped >= 0.9 * losses && medianTicks !== null && medianTicks >= ticksFromSeconds(20))
      add(
        'unrecoverable-snowball',
        'fail',
        stuck,
        { trapped, losses, medianTicks },
        'Offer a way back after losing half of the starting health.',
      )
  }
  const report: PlaytestReport = {
    format: 1,
    kind: 'playtestReport',
    ...lab.about,
    run: { seeds, seconds: options.seconds, players, ...(state && { state }) },
    readings,
    results: { pacing },
    findings,
    coverage,
  }
  return { report, pacing, evidence, marks }
}
