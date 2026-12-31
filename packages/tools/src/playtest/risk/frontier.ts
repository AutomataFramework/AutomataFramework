import { secondsFromTicks, type Play } from '@automataframework/core'
import type { Player } from '../personas/personas.ts'
import type { Finding } from '../report.ts'

export type Sample = {
  persona: Player
  ticks: number
  score: number
  outcome: 'win' | 'lose' | null
  incidents: number
  entered: boolean
  play?: Play
}

type PersonaResult = {
  persona: Player
  clearRate: number
  surviveRate: number
  medianScore: number
  unscathedRate: number
  incidentsPerMinute: number
  enteredRiskRate: number
}
export type RiskResult = {
  whole: PersonaResult[]
  forks: PersonaResult[]
  timidBeatsGreedy: number
  noviceShare: number
  frontier: 'healthy' | 'unhealthy' | 'unproven'
}

export const players = ['timid', 'greedy', 'novice'] as const
export const secondsPerMinute = 60_000 / 1000

function summarize(samples: Sample[], persona: Player): PersonaResult {
  const runs = samples.filter((run) => run.persona === persona)
  const rate = (matches: (run: Sample) => boolean) => runs.filter(matches).length / runs.length
  const scores = runs.map((run) => run.score).toSorted((left, right) => left - right)
  const middle = Math.floor(scores.length / 2)
  const seconds = secondsFromTicks(runs.reduce((sum, run) => sum + run.ticks, 0))
  const incidents = runs.reduce((sum, run) => sum + run.incidents, 0)
  return {
    persona,
    clearRate: rate((run) => run.outcome === 'win'),
    surviveRate: rate((run) => run.outcome !== 'lose'),
    medianScore: (scores[middle]! + scores[Math.floor((scores.length - 1) / 2)]!) / 2,
    unscathedRate: rate((run) => !run.incidents),
    incidentsPerMinute: seconds ? (incidents * secondsPerMinute) / seconds : 0,
    enteredRiskRate: rate((run) => run.entered),
  }
}

export function frontier(whole: Sample[], branches: Sample[], measured: boolean) {
  const timid = summarize(whole, 'timid')
  const greedy = summarize(whole, 'greedy')
  const novice = summarize(whole, 'novice')
  const skilled = whole.filter((run) => run.persona === 'greedy')
  const safe = whole.filter((run) => run.persona === 'timid').filter((run, index) => run.score >= skilled[index]!.score)
  const count = skilled.length
  const timidBeatsGreedy = safe.length / count
  const noviceShare = greedy.medianScore ? novice.medianScore / greedy.medianScore : Number(novice.medianScore === 0)
  const healthy =
    greedy.medianScore >= 1.25 * timid.medianScore &&
    greedy.incidentsPerMinute >= 2 * timid.incidentsPerMinute &&
    greedy.unscathedRate >= 0.2 &&
    greedy.unscathedRate <= 0.9 &&
    noviceShare >= 0.4 &&
    noviceShare <= 0.85
  const risk: RiskResult = {
    whole: [timid, greedy, novice],
    forks: branches.length ? players.map((name) => summarize(branches, name)) : [],
    timidBeatsGreedy,
    noviceShare,
    frontier: !measured || count < 10 ? 'unproven' : healthy ? 'healthy' : 'unhealthy',
  }
  const findings: Finding[] = []
  const evidence = new Map<Finding, Play>()
  function add(id: string, level: Finding['level'], sample: Sample, values: Finding['evidence'], fix: string) {
    const { persona, play } = sample
    const finding: Finding = { test: 'risk', id, level, persona, evidence: values, fix }
    if (play) {
      finding.seed = play.seed
      finding.tick = play.end.tick
      evidence.set(finding, play)
    }
    findings.push(finding)
  }
  const { clearRate, unscathedRate, enteredRiskRate } = greedy
  const beginner = whole.filter((run) => run.persona === 'novice')
  if (count < 10) add('too-few-seeds', 'note', skilled[0]!, { seedsFinished: count }, 'Finish at least ten seeds.')
  else {
    if (timidBeatsGreedy >= 0.6 && timid.clearRate >= clearRate)
      add(
        'safe-beats-greedy',
        'fail',
        safe[0]!,
        { timidBeatsGreedy, timidClearRate: timid.clearRate, clearRate },
        'Pay more for taking risks.',
      )
    if (unscathedRate >= 0.95 && enteredRiskRate >= 0.5)
      add(
        'toothless-risk',
        'fail',
        skilled.find((run) => run.entered && !run.incidents)!,
        { unscathedRate, enteredRiskRate },
        'Give dangerous places a cost.',
      )
    const rates = { noviceShare, noviceClearRate: novice.clearRate, clearRate }
    const wins = (runs: Sample[]) => runs.filter((run) => run.outcome === 'win').length
    if (noviceShare > 0.9 && noviceShare < 1.1 && Math.abs(wins(beginner) - wins(skilled)) * 10 < count)
      add('novice-ties-skilled', 'fail', beginner[0]!, rates, 'Reward precise decisions and timing.')
    if (clearRate >= 0.8 && novice.clearRate <= 0.05)
      add(
        'novice-wall',
        'warn',
        beginner.find((run) => run.outcome !== 'win')!,
        rates,
        'Give new players longer to react.',
      )
  }
  return { risk, findings, evidence }
}

export function riskTable(risk: RiskResult) {
  return [
    '',
    '## Risk and reward',
    '',
    '| Persona | Clear rate | Median score | Unscathed rate | Incidents per minute |',
    '| --- | --- | --- | --- | --- |',
    ...risk.whole.map(
      ({ persona, clearRate, medianScore, unscathedRate, incidentsPerMinute }) =>
        `| ${persona} | ${clearRate} | ${medianScore} | ${unscathedRate} | ${incidentsPerMinute.toFixed(2)} |`,
    ),
    '',
  ].join('\n')
}
