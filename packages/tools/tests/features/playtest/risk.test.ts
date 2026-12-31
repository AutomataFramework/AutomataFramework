import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempDisposableSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as core from '@automataframework/core'
import { playtestCommands } from '../../../src/playtest/commands/commands.ts'
import { actionsOf } from '../../../src/playtest/personas/actions.ts'
import { persona } from '../../../src/playtest/personas/personas.ts'
import { scripted } from '../../../src/playtest/personas/scripted.ts'
import { frontier, type Sample } from '../../../src/playtest/risk/frontier.ts'
import { runRisk } from '../../../src/playtest/risk/risk.ts'
import { createLab, drainBeats, openLab, runTimeline } from '../../../src/playtest/timeline.ts'
import { createGame } from '../../fixtures/playtest/orchard/src/game.ts'
import { probe } from '../../fixtures/playtest/orchard/src/playtest.ts'
import { cli, mcp } from '../../lib/tools.ts'

const orchard = join(import.meta.dirname, '../../fixtures/playtest/orchard')
const actions = { sticks: ['move'], buttons: ['jump', 'fire'] }
const options = {
  seeds: Array.from({ length: 12 }, (_, index) => index + 1),
  players: 1,
  seconds: 10,
  branchSeconds: 1,
  forkEvery: 600,
  budget: 120,
  actions,
  now: () => 0,
}

function project() {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'orchard-'))
  cpSync(orchard, folder.path, { recursive: true })
  const publicFolder = join(folder.path, 'public')
  renameSync(join(publicFolder, 'manifest.json'), join(publicFolder, 'automata.json'))
  const modules = join(folder.path, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../../core'), join(modules, 'core'), 'junction')
  return folder
}

for (const [row, mode, ids] of [
  ['R1', 'coward', ['safe-beats-greedy', 'novice-ties-skilled']],
  ['R2', 'toothless', ['toothless-risk', 'novice-ties-skilled']],
  ['R3', 'dice', ['safe-beats-greedy', 'novice-ties-skilled']],
  ['R4', 'healthy', []],
] as const) {
  test(
    row + ' orchard ' + mode + ' scores all twelve seeds',
    () => {
      using lab = createLab(createGame(mode), probe)
      const { report, risk, evidence } = runRisk(lab, options)
      expect(report.coverage).toMatchObject({ seedsFinished: 12, stoppedEarly: false })
      expect(report.findings.filter((item) => item.level === 'fail').map((item) => item.id)).toEqual([...ids])
      expect(risk.frontier).toBe(mode === 'healthy' ? 'healthy' : 'unhealthy')
      expect(drainBeats(lab.scout)).toEqual([])
      if (mode === 'healthy') {
        expect(risk.forks.map((item) => item.persona)).toEqual(['timid', 'greedy', 'novice'])
        expect(risk.whole[0]!.enteredRiskRate).toBe(0)
        expect(risk.whole[1]!.enteredRiskRate).toBeGreaterThan(0)
      }
      for (const play of evidence.values()) expect(core.replayPlay(lab.game, play, lab.scout).same).toBe(true)
    },
    30000,
  )
}

test('V-2 the budget stops only between seeds and reports and plays repeat byte for byte', async () => {
  using folder = project()
  const command = playtestCommands[0]!
  async function run(output: string) {
    let counter = 0
    const settings = command.input.parse({ output, seconds: 1, budget: 1, forkEvery: 30, branchSeconds: 1 })
    const result = await command.run(settings, { cwd: folder.path, env: {}, say() {} }, () => counter++ * 1000)
    if (!result.ok) throw Error(JSON.stringify(result.problems))
    const read = (file: string) => readFileSync(join(folder.path, output, file), 'utf8')
    const { findings, coverage } = result.value
    expect(coverage).toEqual({ seedsFinished: 1, stoppedEarly: true, ticksPlayed: 5.5 * core.ticksPerSecond })
    expect(findings.map(({ id, level }) => [id, level])).toEqual([['too-few-seeds', 'note']])
    expect(JSON.parse(read('report.json'))).toEqual(result.value)
    return [read('report.json'), read('report.md'), read(findings[0]!.play!)]
  }
  expect(await run('first')).toEqual(await run('second'))
})

test('playtest risk: command line accepts both branch flags, reports each failure once and exits one', async () => {
  using folder = project()
  const result = await cli(folder.path, [
    'playtest',
    'risk',
    '--seconds',
    '1',
    '--fork-every',
    '30',
    '--branch-seconds',
    '1',
    '--output',
    'audit',
  ])
  expect(result.code).toBe(1)
  expect(result.said.match(/safe-beats-greedy/g)).toHaveLength(1)
  const read = (file: string) => readFileSync(join(folder.path, 'audit', file), 'utf8')
  const report = JSON.parse(read('report.json'))
  expect(report.coverage.ticksPlayed).toBe(12 * 5.5 * core.ticksPerSecond)
  expect(read('report.md')).toContain('| timid |')
  expect(report.results.risk.forks.map((item: { medianScore: number }) => item.medianScore)).toEqual(
    Array(3).fill(core.ticksPerSecond),
  )
  using lab = await openLab(folder.path)
  for (const finding of report.findings) {
    const play = JSON.parse(read(finding.play))
    expect(core.replayPlay(lab.game, play, lab.main).same).toBe(true)
  }
}, 30000)

test('playtest risk: MCP returns the written report and preserves a named start in evidence', async () => {
  using folder = project()
  const states = join(folder.path, 'tests/states')
  mkdirSync(states, { recursive: true })
  const from = { start: { players: 2, seed: 42 } }
  writeFileSync(
    join(states, 'pair.json'),
    JSON.stringify({ format: 1, kind: 'testState', id: 'pair', label: 'Pair', from }),
  )
  const result = await mcp(folder.path, 'playtest_risk', { state: 'pair', seeds: '3,7,9', seconds: 1 })
  expect(result.error).toBe(false)
  const read = (name: string) => readFileSync(join(folder.path, 'playtests', name), 'utf8')
  const report = JSON.parse(read('report.json'))
  expect(result.said).toContain(JSON.stringify(report, null, 2))
  expect(report.run).toMatchObject({ state: 'pair', seeds: [3, 7, 9], players: 2 })
  expect(JSON.parse(read(report.findings[0].play))).toMatchObject(from.start)
})

test('I6 the first declared stick drives all candidates, with at most twelve probes per decision', async () => {
  using folder = project()
  const path = join(folder.path, 'public/controls.json')
  const controls = JSON.parse(readFileSync(path, 'utf8'))
  controls.actions.unshift({ ...controls.actions[0], id: 'zoom', pad: ['stick:right'], keys: [] })
  writeFileSync(path, JSON.stringify(controls))
  using lab = await openLab(folder.path)
  const set = actionsOf(core.contentSet(lab.main))
  expect(set).toEqual({ buttons: actions.buttons, sticks: ['zoom', 'move'] })
  set.buttons.push('extra', 'overflow')
  const next = persona('greedy', 1, set)
  const candidates: core.PlayerInput[] = []
  for (let tick = 0; tick < 10; tick++)
    next(tick, (lag) => (input, ticks) => {
      expect([lag, ticks]).toEqual([0, 20])
      candidates.push(input)
      return {
        reward: input.sticks.zoom?.[0] ?? 0,
        vitality: 1,
        progress: 0,
        incidents: 0,
        fatal: 0,
        atRisk: false,
        won: false,
      }
    })
  expect(candidates).toHaveLength(12)
  expect(candidates[0]).toEqual({ down: [], sticks: {} })
  expect(candidates.slice(1, 9).every((item) => Object.keys(item.sticks).join() === 'zoom')).toBe(true)
  expect(candidates.slice(9).map((item) => item.sticks.zoom)).toEqual([
    [1, 0],
    [1, 0],
    [1, 0],
  ])
})

test('scripted inputs idle, hold or press once every six ticks', () => {
  using lab = createLab(createGame('coward'), probe)
  const run = (name: Parameters<typeof scripted>[0]) =>
    runTimeline(lab, { seed: 1, players: 1, ticks: 13 }, scripted(name, actions)).frames
  expect(run('passive').every(({ inputs }) => !inputs.length)).toBe(true)
  expect(run('hold:jump').every(({ inputs }) => inputs[0]?.down.includes('jump'))).toBe(true)
  expect(
    run('mash:fire')
      .filter(({ inputs }) => inputs[0]?.down.includes('fire'))
      .map(({ tick }) => tick),
  ).toEqual([1, 7, 13])
})

function judge(wins: number, score: number) {
  const samples: Sample[] = []
  for (let index = 0; index < 10; index++) {
    const base = { ticks: core.ticksPerSecond, incidents: 0, entered: false }
    samples.push(
      { ...base, persona: 'timid', score: 1, outcome: null },
      { ...base, persona: 'greedy', score: 10, outcome: 'win' },
      { ...base, persona: 'novice', score, outcome: index < wins ? 'win' : null },
    )
  }
  return frontier(samples, [], false)
}

test('a ten-point gap is not a tie, a novice wall warns and fallback scores stay unproven', () => {
  expect(judge(9, 10).findings).toEqual([])
  expect(judge(10, 9).findings).toEqual([])
  expect(judge(0, 1).findings).toMatchObject([{ id: 'novice-wall', level: 'warn' }])
  expect(judge(0, 1).risk.frontier).toBe('unproven')
})

test('a named mid-game play keeps its seed, truncated inputs and replay hash', async () => {
  using folder = project()
  using lab = await openLab(folder.path)
  const recording = core.recordPlay(lab.game, { players: 1, seed: 88 }, lab.about, lab.main)
  for (let index = 0; index < 40; index++) recording.push([{ down: [], sticks: { move: [1, 0] } }])
  const state = { format: 1, kind: 'testState', id: 'cut', label: 'Cut', from: { play: 'walk', tick: 23 } }
  mkdirSync(join(folder.path, 'tests/states'), { recursive: true })
  mkdirSync(join(folder.path, 'plays'))
  writeFileSync(join(folder.path, 'tests/states/cut.json'), JSON.stringify(state))
  writeFileSync(join(folder.path, 'plays/walk.json'), JSON.stringify(recording.finish()))
  const binary = join(import.meta.dirname, '../../../dist/bin.js')
  const output = execFileSync(
    'node',
    [binary, 'playtest', 'risk', '--state', 'cut', '--seeds', '1', '--seconds', '1'],
    {
      cwd: folder.path,
      encoding: 'utf8',
    },
  )
  expect(output).toContain('too-few-seeds')
  const read = (name: string) => JSON.parse(readFileSync(join(folder.path, 'playtests', name), 'utf8'))
  const play = read(read('report.json').findings[0].play)
  expect(play.seed).toBe(88)
  expect(play.end.tick).toBe(23 + core.ticksPerSecond)
  expect(core.replayPlay(lab.game, play, lab.main).same).toBe(true)
}, 30000)
