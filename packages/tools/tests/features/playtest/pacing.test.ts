import { expect, test } from 'bun:test'
import { cpSync, mkdirSync, mkdtempDisposableSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as core from '@automataframework/core'
import { playtestCommands } from '../../../src/playtest/commands/commands.ts'
import { heartbeat, stretches } from '../../../src/playtest/pacing/heartbeat.ts'
import { nearMiss, rates } from '../../../src/playtest/pacing/near-miss.ts'
import { runPacing } from '../../../src/playtest/pacing/pacing.ts'
import { secondsPerMinute } from '../../../src/playtest/risk/frontier.ts'
import { createLab, openLab, runTimeline } from '../../../src/playtest/timeline.ts'
import { createGame } from '../../fixtures/playtest/hallway/src/game.ts'
import { probe } from '../../fixtures/playtest/hallway/src/playtest.ts'
import { cli, mcp } from '../../lib/tools.ts'

const seeds = Array.from({ length: 12 }, (_, index) => index + 1)
const options = {
  seeds,
  players: 1,
  seconds: secondsPerMinute,
  budget: 120,
  actions: { buttons: ['jump', 'fire'], sticks: ['move'] },
  now: () => 0,
}
const idle = { buttons: [], sticks: [] }

for (const [row, mode, seconds] of [
  ['P1', 'empty', 20],
  ['P2', 'relentless', 30],
  ['P3', 'snowball', 40],
  ['P4', 'heartbeat', secondsPerMinute],
] as const) {
  test(
    row + ' hallway ' + mode + ' across twelve seeds',
    () => {
      using lab = createLab(createGame(mode), probe)
      const { report, pacing, evidence } = runPacing(lab, { ...options, seconds })
      expect(report.coverage).toMatchObject({ seedsFinished: 12, stoppedEarly: false })
      const levels = Object.fromEntries(report.findings.map(({ id, level }) => [id, level]))
      if (mode === 'empty') {
        expect(levels).toMatchObject({ 'dead-air': 'fail', 'unanswered-input': 'fail', 'no-drama': 'warn' })
        expect(pacing.deadAir).toHaveLength(24)
        expect(pacing.unansweredInputShare).toBe(1)
        expect(pacing.medianResponseTicks).toBeNull()
      }
      if (mode === 'relentless') {
        expect(levels['no-breather']).toBe('warn')
        expect(pacing.longestWithoutBreatherSeconds).toBe(30)
        expect(pacing.windows).toHaveLength(24 * 26)
      }
      if (mode === 'snowball') {
        expect(levels['unrecoverable-snowball']).toBe('fail')
        expect(pacing.snowball).toEqual(
          seeds.flatMap((seed) =>
            Array.from({ length: 2 }, () => ({ seed, deficitTick: core.ticksPerSecond, tried: 3, recovered: 0 })),
          ),
        )
      }
      if (mode === 'heartbeat') {
        expect(report.findings.filter(({ level }) => level === 'fail')).toEqual([])
        expect(levels['no-drama']).toBeUndefined()
        expect(pacing.comebackRate).toBeGreaterThan(0)
        expect(pacing.nearMissRate).toBe(pacing.comebackRate)
      }
      for (const play of evidence.values()) expect(core.replayPlay(lab.game, play, lab.scout).same).toBe(true)
    },
    300_000,
  )
}

test('P1 without a probe still detects dead air but cannot establish drama or recovery', () => {
  using lab = createLab(createGame('empty'))
  const { report } = runPacing(lab, { ...options, seeds: seeds.slice(0, 5), seconds: 10 })
  expect(report.readings.vitality).toBe('fallback')
  expect(report.findings.map(({ id }) => id)).toEqual(['dead-air', 'unanswered-input', 'unproven'])
}, 30000)

test('idle dead air warns at fifteen seconds and does not join runs', () => {
  using lab = createLab(createGame('empty'), probe)
  const run = (seconds: number) => runPacing(lab, { ...options, seeds: [1], seconds, actions: idle })
  expect(run(14).report.findings).toEqual([])
  const { report, pacing } = run(15)
  expect(report.findings).toMatchObject([{ id: 'dead-air', level: 'warn' }])
  expect(pacing.deadAir).toEqual(Array.from({ length: 2 }, () => ({ startTick: 1, seconds: 15 })))
  expect(pacing.unansweredInputShare).toBe(0)
}, 30000)

test('overlapping windows count presses once, match later feedback and ignore player two', () => {
  using lab = createLab(createGame('empty'))
  const { frames } = runTimeline(lab, { seed: 1, players: 2, ticks: core.ticksFromSeconds(6) })
  const press = { down: ['jump'], sticks: {} }
  frames[1]!.inputs = [{ down: [], sticks: {} }, press]
  const channels = ['death', 'hit', 'flash', 'sign', 'tip', 'sound'] as const
  frames[2]!.beats = channels.map((channel) => ({ tick: 3, channel }))
  frames[3]!.beats = [{ tick: 4, channel: 'shake', strength: 0.7 }]
  frames[4]!.changes = 2
  const edge = core.ticksFromSeconds(5) - 1
  frames[edge]!.inputs = [press]
  frames[edge + 1]!.inputs = [press]
  frames[edge + 30]!.changes = 1
  frames[edge + 31]!.inputs = [press]
  const { windows, responses, unanswered, inputs } = heartbeat(frames)
  expect(windows[0]).toEqual({ startTick: 1, beatLoad: 8, changes: 2, inputEdges: 1, responseTicks: 30, pulse: 0.9 })
  expect(windows[1]).toMatchObject({ startTick: core.ticksPerSecond + 1, inputEdges: 2, responseTicks: 30 })
  expect({ responses, unanswered, inputs }).toEqual({ responses: [30], unanswered: 1, inputs: 2 })
})

const pulse = (value: number, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    startTick: index * core.ticksPerSecond + 1,
    beatLoad: value * 10,
    changes: 0,
    inputEdges: 0,
    responseTicks: null,
    pulse: value,
  }))

test('intermittent input still warns after fifteen quiet seconds unless active dead air already failed', () => {
  const quiet = pulse(0, 11)
  for (const window of quiet.slice(3, 8)) window.inputEdges = 1
  expect(stretches(quiet.slice(0, 10)).deadAir).toEqual([])
  expect(stretches(quiet).deadAir).toEqual([{ startTick: 1, seconds: 15, active: false }])
  quiet[8]!.inputEdges = 1
  expect(stretches(quiet).deadAir).toEqual([{ startTick: quiet[3]!.startTick, seconds: 10, active: true }])
})

test('empty frames and runs have no near misses and zero rates', () => {
  expect(nearMiss([])).toEqual({ comeback: false, nearVictoryLoss: false })
  expect(rates([])).toEqual({ nearMissRate: 0, comebackRate: 0, nearVictoryLossRate: 0 })
})

test('a three-second breather separates intense stretches', () => {
  const rest = pulse(0.3, 3)
  const intense = pulse(0.8, 25)
  expect(stretches([...intense, ...rest, ...intense])).toMatchObject({ longest: 29, relentless: false })
  expect(stretches([...rest, ...pulse(0.8, 26)])).toMatchObject({ longest: 30, relentless: true })
})

test('slow feedback and unanswered inputs use the next actual response', () => {
  const game: core.Game<number> = {
    init: () => 0,
    update(state, _inputs, simulation) {
      if ((core.gameTick(simulation) + 1) % 40 === 0) core.popup(simulation, 'late')
      return state
    },
  }
  using lab = createLab(game)
  const { report, pacing } = runPacing(lab, { ...options, seeds: [1, 2], seconds: 8 })
  expect(pacing.medianResponseTicks).toBeGreaterThan(12)
  expect(pacing.unansweredInputShare).toBeGreaterThan(0.2)
  expect(report.findings).toContainEqual(expect.objectContaining({ id: 'slow-feedback', level: 'warn' }))
  expect(report.findings).toContainEqual(expect.objectContaining({ id: 'unanswered-input', level: 'fail' }))
}, 30000)

test('a recovered loss near victory counts once and all three forks see the recovery', () => {
  const game: core.Game<number> = {
    init: () => 0,
    update(state, _inputs, simulation) {
      if (core.gameTick(simulation) === 9) core.lose(simulation)
      return state
    },
  }
  using lab = createLab(game, { vitality: ({ tick }) => (tick === 1 ? 0.19 : 0.5), progress: () => 0.85 })
  const { report, pacing } = runPacing(lab, { ...options, seeds: [1], actions: idle })
  expect(pacing).toMatchObject({ comebackRate: 1, nearVictoryLossRate: 1, nearMissRate: 1 })
  expect(pacing.snowball).toEqual(
    Array.from({ length: 2 }, () => ({ seed: 1, deficitTick: 1, recovered: 3, tried: 3 })),
  )
  expect(report.findings).toMatchObject([{ id: 'always-on-the-edge', level: 'warn' }])
})

const fallbackFindings = (hits: number) => {
  const game: core.Game<number> = {
    init: () => 0,
    update(state, _inputs, simulation) {
      const tick = core.gameTick(simulation) + 1
      if (tick <= hits) core.hitFlash(simulation, 1)
      if (tick === 4) core.lose(simulation)
      return state
    },
  }
  using lab = createLab(game, { progress: () => 0.9 })
  return runPacing(lab, { ...options, seeds: [1, 2], actions: idle }).report.findings.map(({ id }) => id)
}

test('fallback vitality needs three incidents in one run before warning about close calls', () => {
  expect(fallbackFindings(1)).toEqual(['unproven'])
  expect(fallbackFindings(2)).toEqual(['always-on-the-edge'])
})

function hallway(mode: 'empty' | 'relentless' | 'heartbeat') {
  const directory = join(import.meta.dirname, '../../../../../dist/automata-tests')
  mkdirSync(directory, { recursive: true })
  const folder = mkdtempDisposableSync(join(directory, 'hallway-'))
  cpSync(join(import.meta.dirname, '../../fixtures/playtest/hallway'), folder.path, { recursive: true })
  const path = join(folder.path, 'src/game.ts')
  writeFileSync(path, readFileSync(path, 'utf8').replace("createGame('empty')", "createGame('" + mode + "')"))
  renameSync(join(folder.path, 'public/manifest.json'), join(folder.path, 'public/automata.json'))
  return folder
}

test('playtest pacing: command line writes replayable failures and exits one for dead air', async () => {
  using folder = hallway('empty')
  const result = await cli(folder.path, [
    'playtest',
    'pacing',
    '--seeds',
    '1',
    '--players',
    '2',
    '--seconds',
    '10',
    '--output',
    'audit',
  ])
  expect(result.code).toBe(1)
  expect(result.said).toContain('dead-air')
  const read = (name: string) => readFileSync(join(folder.path, 'audit', name), 'utf8')
  const report = JSON.parse(read('report.json'))
  expect(report.run.players).toBe(2)
  const markdown = read('report.md')
  expect(markdown).toContain('## Pacing')
  expect(markdown).toContain('## Heartbeat')
  expect(markdown.match(/dead-air \|$/gm)).toHaveLength(12)
  expect(markdown).toContain('| 1 |  | dead-air |')
  using lab = await openLab(folder.path)
  for (const finding of report.findings) {
    expect(core.replayPlay(lab.game, JSON.parse(read(finding.play)), lab.main).same).toBe(true)
  }
}, 30000)

test('heartbeat without button feedback fails the same command', async () => {
  using folder = hallway('heartbeat')
  const path = join(folder.path, 'src/game.ts')
  writeFileSync(path, readFileSync(path, 'utf8').replace("popup(simulation, 'action')", 'void 0'))
  const result = await cli(folder.path, ['playtest', 'pacing', '--seeds', '1', '--seconds', '12'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('unanswered-input')
}, 30000)

test('pacing stops between seeds and repeats both reports and evidence byte for byte', async () => {
  using folder = hallway('relentless')
  const command = playtestCommands.find((one) => one.name === 'playtest pacing')!
  async function run(output: string) {
    let clock = 0
    const settings = command.input.parse({ output, seconds: 30, budget: 1 })
    const result = await command.run(settings, { cwd: folder.path, env: {}, say() {} }, () => clock++ * 1000)
    if (!result.ok) throw Error(JSON.stringify(result.problems))
    expect(result.value.coverage).toEqual({
      seedsFinished: 1,
      stoppedEarly: true,
      ticksPlayed: core.ticksFromSeconds(30) * 2,
    })
    const read = (file: string) => readFileSync(join(folder.path, output, file), 'utf8')
    const markdown = read('report.md')
    expect(markdown).toContain('| 1 | ████████ | relentless |')
    return [read('report.json'), markdown, read(result.value.findings[0]!.play!)]
  }
  expect(await run('first')).toEqual(await run('second'))
}, 60000)

test('playtest pacing: MCP returns the report for a named start', async () => {
  using folder = hallway('relentless')
  expect((await cli(folder.path, ['playtest', 'pacing', '--seeds', '1', '--seconds', '1'])).code).toBe(0)
  const states = join(folder.path, 'tests/states')
  mkdirSync(states, { recursive: true })
  const from = { start: { players: 2, seed: 42 } }
  writeFileSync(
    join(states, 'pair.json'),
    JSON.stringify({ format: 1, kind: 'testState', id: 'pair', label: 'Pair', from }),
  )
  const result = await mcp(folder.path, 'playtest_pacing', { state: 'pair', seeds: '3,7', seconds: 1 })
  expect(result.error).toBe(false)
  const report = JSON.parse(readFileSync(join(folder.path, 'playtests/report.json'), 'utf8'))
  expect(report.run).toMatchObject({ state: 'pair', seeds: [3, 7], players: 2 })
  expect(result.said).toContain(JSON.stringify(report, null, 2))
}, 30000)
