import { expect, test } from 'bun:test'
import { cpSync, mkdirSync, mkdtempDisposableSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as core from '@automataframework/core'
import { playtestCommands } from '../../../src/playtest/commands/commands.ts'
import { analyse, runEntropy, symbolOf } from '../../../src/playtest/entropy/entropy.ts'
import type { Run } from '../../../src/playtest/entropy/exploits.ts'
import { paths } from '../../../src/playtest/entropy/paths.ts'
import type { PlaytestReport } from '../../../src/playtest/report.ts'
import { createLab, openLab } from '../../../src/playtest/timeline.ts'
import { createGame } from '../../fixtures/playtest/turret/src/game.ts'
import { probe } from '../../fixtures/playtest/turret/src/playtest.ts'
import { cli, mcp } from '../../lib/tools.ts'

const settings = {
  seeds: Array.from({ length: 12 }, (_, index) => index + 1),
  seconds: 6,
  players: 1,
  budget: 120,
  now: () => 0,
  actions: { buttons: ['jump', 'fire'], sticks: ['move'] },
}

for (const [row, mode, expected] of [
  ['E1', 'mash', ['one-button-exploit', 'one-symbol-play']],
  ['E2', 'corner', ['safe-corner', 'passive-win']],
  ['E3', 'spawn', ['spawn-kill']],
  ['E4', 'healthy', []],
  ['E1 without a probe', 'mash', ['one-button-exploit', 'one-symbol-play']],
] as const) {
  test(
    row + ' turret ' + mode + ' across twelve seeds',
    () => {
      const bare = row === 'E1 without a probe'
      using lab = createLab(createGame(mode), bare ? {} : probe)
      const { entropy, report, evidence } = runEntropy(lab, settings)
      expect(report.coverage).toMatchObject({ seedsFinished: 12, stoppedEarly: false })
      const failures = report.findings.filter(({ level }) => level === 'fail').map(({ id }) => id)
      for (const id of expected) expect(failures).toContain(id)
      if (bare) expect(entropy.coverage).toBeUndefined()
      if (mode === 'healthy') {
        expect(failures).toEqual([])
        expect(entropy.oneButton.every(({ scoreShare }) => scoreShare === 0)).toBe(true)
      }
      if (mode === 'corner') {
        expect(entropy.passive.medianProgress).toBe(0.5)
        expect(entropy.campingShare!).toBeGreaterThan(0.5)
      }
      if (mode === 'mash') {
        expect(entropy.dominantSymbolShare).toBe(1)
        expect(entropy.passive.firstIncidentTick).toBeNull()
        expect(entropy.oneButton).toEqual(
          ['jump', 'fire'].flatMap((action) =>
            (['hold', 'mash'] as const).map((method) => ({
              action,
              mode: method,
              scoreShare: Number(action === 'fire'),
              winRate: Number(action === 'fire'),
            })),
          ),
        )
      }
      expect(evidence.size).toBe(report.findings.length)
      for (const play of evidence.values()) expect(core.replayPlay(lab.game, play, lab.scout).same).toBe(true)
    },
    60000,
  )
}

function sample(persona: Run['persona'], changes: Partial<Run> = {}): Run {
  return {
    persona,
    symbols: new Map([['idle', 4]]),
    points: [],
    incident: null,
    score: 0,
    progress: 0,
    outcome: null,
    play: {
      format: 1,
      id: 'sample',
      game: 'turret',
      build: '',
      seed: 1,
      players: 1,
      runs: [],
      end: { tick: 4, hash: '' },
    },
    ...changes,
  }
}

const basic = [sample('timid'), sample('novice'), sample('greedy'), sample('passive')]

const symbol = (x: number, y: number, down: string[] = []) =>
  symbolOf(
    [
      { down, sticks: { aim: [1, 0], move: [x, y] } },
      { down: ['other'], sticks: {} },
    ],
    'move',
  )

test('symbols use player zero, eight sectors, neutral and sorted buttons', () => {
  expect(symbol(0, 0)).toBe(symbolOf([], 'move'))
  expect(symbol(1, 0, ['fire', 'jump'])).toBe(symbol(0.7, 0.1, ['jump', 'fire']))
  expect(new Set([-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => symbol(x, y)))).size).toBe(9)
})

test('entropy averages separate timelines against a shared alphabet and handles one symbol', () => {
  expect(analyse(basic, []).entropy.normalisedEntropy).toEqual({ timid: 0, greedy: 0, novice: 0 })
  const runs = [
    ...basic,
    sample('greedy', {
      outcome: 'win',
      symbols: new Map([
        ['jump', 2],
        ['fire', 2],
      ]),
    }),
    sample('novice', { symbols: new Map([['move', 4]]) }),
  ]
  const { entropy, findings } = analyse(runs, [])
  expect(entropy.normalisedEntropy).toEqual({ timid: 0, greedy: 0.25, novice: 0 })
  expect(entropy.dominantSymbolShare).toBe(0.5)
  expect(findings).toEqual([])
})

const winner = (...values: number[]) =>
  sample('greedy', {
    outcome: 'win',
    points: values.map((x) => ({ x, y: 3, hazard: false })),
  })

test('the grid spans sixteen cells, including its right edge, even at zero height', () => {
  const first = winner(0, 0.9, 1, 16)
  const second = winner(1, 15, 16)
  const result = paths([first, second])
  expect(result.coverage).toBeCloseTo(5 / 6)
  expect(result.pathDiversity).toBeCloseTo(1 / 3)
  expect(result.campingShare).toBe(0)
  const same = Array.from({ length: 4 }, () => winner(2, 2))
  expect(analyse([...basic, ...same], []).findings).toContainEqual(
    expect.objectContaining({ id: 'single-path', level: 'warn' }),
  )
  expect(analyse([...basic, ...same.slice(1)], []).findings.some(({ id }) => id === 'single-path')).toBe(false)
})

const hit = (incident: number) => sample('passive', { incident, outcome: 'lose' })
const findingLevels = (...runs: Run[]) => analyse([...basic, ...runs], []).findings.map(({ id, level }) => [id, level])

test('passive safety needs greedy incidents and spawn warnings use the earliest incident', () => {
  expect(findingLevels(sample('greedy', { incident: 3 }))).toEqual([['passive-safe', 'warn']])
  const second = core.ticksPerSecond
  expect(findingLevels(hit(second * 2))).toEqual([])
  expect(findingLevels(hit(second * 2 - 1))).toEqual([['spawn-kill', 'warn']])
  expect(findingLevels(hit(second * 2), hit(second))).toEqual([['spawn-kill', 'warn']])
  expect(findingLevels(hit(second), hit(second - 1))).toEqual([['spawn-kill', 'fail']])
})

test('only hazard ticks count towards camping, and a positive score share can expose a losing button', () => {
  const points = [true, true, false, false].map((hazard) => ({ x: 0, y: 1, hazard }))
  const runs = [
    sample('timid'),
    sample('novice'),
    sample('greedy', { score: 10, points }),
    sample('passive'),
    sample('hold:fire', { score: 8, outcome: 'lose' }),
    sample('mash:fire', { score: 7 }),
  ]
  const { findings, entropy } = analyse(runs, ['fire'])
  expect(entropy.campingShare).toBe(0.5)
  expect(findings.map(({ id, persona }) => [id, persona])).toEqual([['one-button-exploit', 'hold:fire']])
})

function project(mode: 'mash' | 'healthy' | 'corner') {
  const root = join(import.meta.dirname, '../../../../../dist/automata-tests')
  mkdirSync(root, { recursive: true })
  const folder = mkdtempDisposableSync(join(root, 'turret-'))
  cpSync(join(import.meta.dirname, '../../fixtures/playtest/turret'), folder.path, { recursive: true })
  renameSync(join(folder.path, 'public/manifest.json'), join(folder.path, 'public/automata.json'))
  const game = join(folder.path, 'src/game.ts')
  writeFileSync(game, readFileSync(game, 'utf8').replace("createGame('mash')", "createGame('" + mode + "')"))
  return folder
}

test('playtest entropy: command line reports exploits and returns zero for warnings', async () => {
  using mash = project('mash')
  using healthy = project('healthy')
  const args = ['playtest', 'entropy', '--seeds', '1', '--seconds', '4', '--output', 'audit']
  const failed = await cli(mash.path, args)
  expect(failed.code).toBe(1)
  expect(failed.said).toContain('one-symbol-play')
  expect(failed.said).toContain('one-button-exploit')
  const warned = await cli(healthy.path, args)
  expect(warned.code).toBe(0)
  expect(warned.said).toContain('spawn-kill')
  expect(readFileSync(join(healthy.path, 'audit/report.md'), 'utf8')).toContain('| fire | mash |')
}, 30000)

test('playtest entropy: MCP returns the report and preserves a named state in replay evidence', async () => {
  using folder = project('healthy')
  const states = join(folder.path, 'tests/states')
  mkdirSync(states, { recursive: true })
  using lab = await openLab(folder.path)
  const start = { seed: 42, players: 2 }
  const recording = core.recordPlay(lab.game, start, lab.about, lab.main)
  for (let tick = 0; tick < 12; tick++) recording.push([])
  mkdirSync(join(folder.path, 'plays'))
  writeFileSync(join(folder.path, 'plays/opening.json'), JSON.stringify(recording.finish()))
  const from = { play: 'opening', tick: 12 }
  writeFileSync(
    join(states, 'pair.json'),
    JSON.stringify({ format: 1, kind: 'testState', id: 'pair', label: 'Pair', from }),
  )
  const result = await mcp(folder.path, 'playtest_entropy', { seeds: '3,7', seconds: 4, state: 'pair' })
  expect(result.error).toBe(false)
  const read = (file: string) => JSON.parse(readFileSync(join(folder.path, 'playtests', file), 'utf8'))
  const report = read('report.json')
  expect(result.said).toContain(JSON.stringify(report, null, 2))
  expect(report.run).toEqual({ seeds: [3, 7], seconds: 4, players: 2, state: 'pair' })
  const play = read(report.findings[0].play)
  expect(play).toMatchObject(start)
  expect(report.results.entropy.passive.firstIncidentTick).toBe(78)
  expect(core.replayPlay(lab.game, play, lab.scout).same).toBe(true)
}, 30000)

test('simultaneous button findings keep distinct replays', async () => {
  using folder = project('corner')
  const result = await cli(folder.path, ['playtest', 'entropy', '--seeds', '1', '--seconds', '4'])
  expect(result.code).toBe(1)
  const read = (file: string) => JSON.parse(readFileSync(join(folder.path, 'playtests', file), 'utf8'))
  const report: PlaytestReport = read('report.json')
  const plays = report.findings.filter(({ id }) => id === 'one-button-exploit').map(({ play }) => read(play!))
  expect(plays).toHaveLength(4)
  expect(new Set(plays.map((play) => JSON.stringify(play.runs))).size).toBe(4)
}, 30000)

test('the budget ends between seeds and every report and replay byte repeats', async () => {
  using folder = project('mash')
  using lab = await openLab(folder.path)
  const command = playtestCommands.find((one) => one.name === 'playtest entropy')!
  async function capture(output: string) {
    let clock = 0
    const options = command.input.parse({ output, seeds: 2, seconds: 4, budget: 1 })
    const result = await command.run(options, { cwd: folder.path, env: {}, say() {} }, () => clock++ * 1000)
    expect(result.ok).toBe(false)
    const read = (file: string) => readFileSync(join(folder.path, output, file), 'utf8')
    const report: PlaytestReport = JSON.parse(read('report.json'))
    expect(report.coverage).toMatchObject({ seedsFinished: 1, stoppedEarly: true })
    expect(report.coverage.ticksPlayed).toBeGreaterThanOrEqual(3 * core.ticksFromSeconds(30))
    const files = report.findings.map(({ play }) => play!)
    expect(new Set(files).size).toBe(files.length)
    const plays = files.map(read)
    for (const play of plays) expect(core.replayPlay(lab.game, JSON.parse(play), lab.main).same).toBe(true)
    return [read('report.json'), read('report.md'), ...plays]
  }
  expect(await capture('first')).toEqual(await capture('second'))
}, 30000)
