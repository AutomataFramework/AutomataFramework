import { ticksFromSeconds, type Inputs, type Play, type Round } from '@automataframework/core'
import type { ActionSet } from '../personas/actions.ts'
import { scorer } from '../personas/lookahead.ts'
import { persona as createPersona, type Player as PersonaName } from '../personas/personas.ts'
import { scripted } from '../personas/scripted.ts'
import { describeReadings } from '../probe.ts'
import type { Finding, PlaytestReport } from '../report.ts'
import { players } from '../risk/frontier.ts'
import { playOf, runTimeline, type Lab, type Policy } from '../timeline.ts'
import { exploits, type Run, type Add, type OneButton } from './exploits.ts'
import { paths } from './paths.ts'

export type EntropyResult = {
  normalisedEntropy: Record<PersonaName, number>
  dominantSymbolShare: number
  coverage?: number
  pathDiversity?: number
  campingShare?: number
  passive: { surviveRate: number; winRate: number; medianProgress: number; firstIncidentTick: number | null }
  oneButton: OneButton[]
}

export function symbolOf(inputs: Inputs, stick?: string) {
  const input = inputs[0]
  const [x, y] = (stick && input?.sticks[stick]) || [0, 0]
  const sector = x || y ? 1 + ((Math.round((Math.atan2(y, x) * 4) / Math.PI) + 8) % 8) : 0
  return JSON.stringify([sector, ...(input?.down.toSorted() ?? [])])
}

export function analyse(runs: Run[], buttons: string[]) {
  const findings: Finding[] = []
  const evidence = new Map<Finding, Play>()
  const add: Add = (id, level, { persona, play }, values, fix) => {
    const finding: Finding = {
      test: 'entropy',
      id,
      level,
      persona,
      seed: play.seed,
      tick: play.end.tick,
      evidence: values,
      fix,
    }
    findings.push(finding)
    evidence.set(finding, play)
  }
  const alphabet = new Set<string>()
  for (const run of runs) for (const key of run.symbols.keys()) alphabet.add(key)
  const scale = alphabet.size > 1 ? Math.log2(alphabet.size) : 1
  function measure(run: Run) {
    const counts = [...run.symbols.values()]
    const ticks = counts.reduce((sum, count) => sum + count, 0)
    let entropy = 0
    let dominant = 0
    for (const count of counts) {
      const share = count / ticks
      entropy -= share * Math.log2(share)
      dominant = Math.max(dominant, share)
    }
    return { run, normalised: entropy / scale, dominant }
  }
  const group = (name: PersonaName) => runs.filter((run) => run.persona === name).map(measure)
  const mean = (samples: ReturnType<typeof measure>[]) =>
    samples.reduce((sum, item) => sum + item.normalised, 0) / samples.length
  const greedy = group('greedy')
  const normalisedEntropy = { timid: mean(group('timid')), greedy: mean(greedy), novice: mean(group('novice')) }
  const winners = greedy.filter(({ run }) => run.outcome === 'win')
  const strongest = (winners.length ? winners : greedy).reduce((left, right) =>
    left.dominant >= right.dominant ? left : right,
  )
  const dominantSymbolShare = strongest.dominant
  if (winners.length && (mean(winners) < 0.15 || dominantSymbolShare > 0.85))
    add(
      'one-symbol-play',
      'fail',
      strongest.run,
      { normalisedEntropy: mean(winners), dominantSymbolShare },
      'Require different inputs to win.',
    )
  const { camper, wins, ...spatial } = paths(runs)
  if (wins && wins >= 4 && spatial.pathDiversity! < 0.1)
    add(
      'single-path',
      'warn',
      runs.find((run) => run.outcome === 'win')!,
      { pathDiversity: spatial.pathDiversity! },
      'Offer another winning route.',
    )
  if (camper && spatial.campingShare! > 0.5)
    add(
      'safe-corner',
      'fail',
      camper,
      { campingShare: spatial.campingShare! },
      'Make threats reach stationary players.',
    )
  const entropy: EntropyResult = { normalisedEntropy, dominantSymbolShare, ...spatial, ...exploits(runs, buttons, add) }
  return { entropy, findings, evidence }
}

type Options = PlaytestReport['run'] & {
  actions: ActionSet
  budget: number
  now: () => number
  initial?: Round
}

export function runEntropy<GameState>(lab: Lab<GameState>, options: Options) {
  const { seeds, seconds, state, players: seats, initial, actions, now, budget } = options
  const deadline = now() + budget * 1000
  const coverage = { ticksPlayed: 0, seedsFinished: 0, stoppedEarly: false }
  const runs: Run[] = []
  for (const seed of seeds) {
    function play(name: Run['persona'], duration: number, policy: Policy<GameState>) {
      const timeline = runTimeline(
        lab,
        { seed, players: seats, ticks: ticksFromSeconds(duration), ...(initial && { initial }) },
        policy,
      )
      const { frames, hazards, incidents, round } = timeline
      coverage.ticksPlayed += frames.length
      const end = frames.at(-1)!
      const symbols = new Map<string, number>()
      const points: Run['points'] = []
      for (const frame of frames) {
        const key = symbolOf(frame.inputs, actions.sticks[0])
        symbols.set(key, (symbols.get(key) ?? 0) + 1)
        if (frame.place) points.push({ ...frame.place.position2D, hazard: hazards.has(frame.tick) })
      }
      runs.push({
        persona: name,
        play: playOf(timeline),
        outcome: end.outcome,
        progress: end.progress,
        score: lab.probe.reward ? end.reward : end.progress,
        incident: incidents.length ? incidents[0]!.tick - round.first : null,
        points,
        symbols,
      })
    }
    for (const name of players) {
      const preference = { fallback: !lab.probe.reward }
      const next = createPersona(name, seed, actions, name === 'greedy' ? preference : undefined)
      const first = initial?.first ?? 0
      play(name, seconds, ({ tick, history }) => [
        next(tick - first, (lag) => scorer(lab, history(), Math.max(first, tick - lag))),
      ])
    }
    play('passive', 30, scripted('passive', actions))
    for (const action of actions.buttons)
      for (const mode of ['hold', 'mash'] as const) {
        const name = `${mode}:${action}` as const
        play(name, 30, scripted(name, actions))
      }
    coverage.seedsFinished++
    if (coverage.seedsFinished < seeds.length && now() >= deadline) {
      coverage.stoppedEarly = true
      break
    }
  }
  const { entropy, findings, evidence } = analyse(runs, actions.buttons)
  const report: PlaytestReport = {
    format: 1,
    kind: 'playtestReport',
    ...lab.about,
    run: { seeds, seconds, players: seats, ...(state && { state }) },
    readings: describeReadings(lab.probe),
    results: { entropy },
    findings,
    coverage,
  }
  return { report, entropy, evidence }
}

export function entropyTable({
  normalisedEntropy,
  dominantSymbolShare,
  passive,
  oneButton,
  coverage,
  pathDiversity,
  campingShare,
}: EntropyResult) {
  const lines = [
    '',
    '## Input variety',
    '',
    ...Object.entries(normalisedEntropy).map(([name, value]) => '- ' + name + ' entropy ' + value.toFixed(3)),
    '- Dominant symbol share ' + dominantSymbolShare.toFixed(3),
  ]
  if (coverage !== undefined)
    lines.push('- Coverage ' + coverage + ', path diversity ' + pathDiversity + ', camping share ' + campingShare)
  lines.push(
    '',
    '## Passive and one-button play',
    '',
    `- Survival rate ${passive.surviveRate}`,
    `- Win rate ${passive.winRate}`,
    `- Median progress ${passive.medianProgress}`,
    `- First incident tick ${passive.firstIncidentTick ?? 'none'}`,
    '',
    '| Action | Mode | Score share | Win rate |',
    '| --- | --- | --- | --- |',
    ...oneButton.map(({ action, mode, scoreShare, winRate }) => `| ${action} | ${mode} | ${scoreShare} | ${winRate} |`),
    '',
  )
  return lines.join('\n')
}
