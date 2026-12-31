import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as core from '@automataframework/core'
import { z } from 'zod'
import { openTestState, stateUsesDevelopment } from '../../check-game-state/test-states.ts'
import { commandRuns, through } from '../../game-browser/open.ts'
import { startInput } from '../../game-runner/runs.ts'
import type { Command, Io } from '../../lib/command-types.ts'
import { fail, ok } from '../../lib/result.ts'
import { runEntropy, type EntropyResult } from '../entropy/entropy.ts'
import { actionsOf } from '../personas/actions.ts'
import { writePlaytestReport } from '../report.ts'
import { secondsPerMinute, type RiskResult } from '../risk/frontier.ts'
import { runRisk } from '../risk/risk.ts'
import { openLab } from '../timeline.ts'

const count = z.coerce.number().int().positive()
const seedList = z
  .string()
  .regex(/^[1-9]\d*(,[1-9]\d*)+$/)
  .refine((list) => {
    const values = list.split(',').map(Number)
    return values.every(Number.isSafeInteger) && new Set(values).size === values.length
  })
const input = z.object({
  seeds: z
    .union([count.max(100_000), seedList])
    .default(12)
    .describe('Number of seeds or a list such as 3,7,9.'),
  seconds: count.default(secondsPerMinute).describe('Seconds per whole run.'),
  players: startInput.players,
  state: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*$/)
    .optional()
    .describe('Start from tests/states/<id>.json.'),
  budget: z.coerce.number().positive().default(120).describe('Seconds before stopping after the current seed.'),
  output: z.string().min(1).default('playtests').describe('Report folder inside the game.'),
})
const riskInput = input.extend({
  forkEvery: count.default(600).describe('Ticks between branches.'),
  branchSeconds: count.default(10).describe('Seconds per branch.'),
})

function entropyTable({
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

function table(risk: RiskResult) {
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

// openTestState has validated the paths and replayed the prefix. Keep those inputs in the evidence.
function prefix(cwd: string, id: string, tick: number) {
  const read = (file: string) => JSON.parse(readFileSync(join(cwd, file), 'utf8'))
  const { from } = read('tests/states/' + id + '.json') as core.TestStateFile
  if ('save' in from) return
  if ('start' in from) return { ...from.start, runs: commandRuns(from, tick) }
  const play: core.Play = read(from.play.endsWith('.json') ? from.play : 'plays/' + from.play + '.json')
  return {
    ...play,
    runs: through(play.runs, tick),
    ...(play.edits && { edits: play.edits.filter((edit) => edit.tick <= tick) }),
  }
}

async function playtest(
  options: z.output<typeof input> | z.output<typeof riskInput>,
  io: Io,
  now = () => performance.now(),
) {
  const { state, output, seeds, ...settings } = options
  try {
    const development = state && stateUsesDevelopment(io.cwd, state) ? io.say : undefined
    using lab = await openLab(io.cwd, development)
    const context = { game: lab.game, host: lab.main, manifest: { id: lab.about.game } }
    const opened = state ? openTestState(io.cwd, state, context) : undefined
    if (opened && !opened.ok) return opened
    if (opened?.value.outcome) throw Error('Choose a test state before the game ends.')
    const initial = opened && core.recordRound(opened.value).finish(opened.value)
    const start = state && initial ? prefix(io.cwd, state, initial.first) : undefined
    const run = {
      ...settings,
      ...(state && { state }),
      ...(initial && { initial }),
      players: opened ? (opened.value.places ?? opened.value.players.length) : options.players,
      seeds:
        typeof seeds === 'number'
          ? Array.from({ length: seeds }, (_, index) => index + 1)
          : seeds.split(',').map(Number),
      actions: actionsOf(core.contentSet(lab.main)),
      now,
    }
    const result =
      'forkEvery' in options
        ? runRisk(lab, { ...run, forkEvery: options.forkEvery, branchSeconds: options.branchSeconds })
        : runEntropy(lab, run)
    const { report, evidence } = result
    const section = 'risk' in result ? table(result.risk) : entropyTable(result.entropy)
    if (state && !start) {
      for (const finding of report.findings) finding.evidence.resumeFromSave = state
    }
    if (start)
      for (const [finding, play] of evidence)
        evidence.set(finding, {
          ...start,
          ...play,
          seed: start.seed,
          players: start.players,
          runs: [...start.runs, ...play.runs],
        })
    const written = writePlaytestReport(io.cwd, output, report, evidence, section)
    const problems: core.Problem[] = []
    for (const finding of written.findings) {
      const message = `${finding.level} ${finding.id} ${JSON.stringify(finding.evidence)}`
      if (finding.level === 'fail')
        problems.push({ file: join(output, 'report.json'), line: 1, message, fix: finding.fix })
      else io.say(message + ' ' + finding.fix)
    }
    return problems.length ? fail(problems) : ok(written)
  } catch (error) {
    return fail([{ file: '', line: 1, message: String(error), fix: 'Check the game, probe and report folder.' }])
  }
}

export const playtestCommands = [
  {
    name: 'playtest risk',
    tool: 'playtest_risk',
    summary: 'Compare rewards and incidents across cautious, greedy and novice play.',
    input: riskInput,
    run: playtest,
  },
  {
    name: 'playtest entropy',
    tool: 'playtest_entropy',
    summary: 'Check input variety, paths and one-button exploits.',
    input,
    run: playtest,
  },
] as const satisfies readonly Command[]
