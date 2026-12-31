import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import * as core from '@automataframework/core'
import { playtestCommands } from '../../../src/playtest/commands/commands.ts'
import { runFairness } from '../../../src/playtest/fairness/fairness.ts'
import { writePlaytestReport } from '../../../src/playtest/report.ts'
import { type Lab, createLab, openLab, playOf, runTimeline } from '../../../src/playtest/timeline.ts'
import { createGame } from '../../fixtures/playtest/ambush/src/game.ts'
import { probe } from '../../fixtures/playtest/ambush/src/playtest.ts'
import { cli, mcp } from '../../lib/tools.ts'

const options = {
  seeds: Array.from({ length: 12 }, (_, index) => index + 1),
  players: 1,
  seconds: 3,
  budget: 120,
  actions: { sticks: ['move'], buttons: ['jump', 'fire'] },
  now: () => 0,
}

for (const [row, mode, failure] of [
  ['F1', 'sniper', 'no-telegraph'],
  ['F2', 'pit', 'unavoidable-trap'],
  ['F3', 'eaten', 'input-eaten'],
  ['F4', 'fair', null],
] as const) {
  test(
    row + ' ambush ' + mode + ' across twelve seeds',
    () => {
      using lab = createLab(createGame(mode), probe)
      const { report, fairness, evidence } = runFairness(lab, options)
      expect(report.coverage).toMatchObject({ seedsFinished: 12, stoppedEarly: false })
      expect(fairness.incidents.length).toBeGreaterThan(0)
      const failures = report.findings.filter((item) => item.level === 'fail').map((item) => item.id)
      if (failure) {
        expect(failures).toContain(failure)
        expect(failures).toContain('mostly-cheap-deaths')
        expect(fairness.cheapRate).toBe(1)
      } else {
        expect(failures).toEqual([])
        expect(fairness.cheapRate).toBe(0)
      }
      if (mode === 'sniper')
        expect(fairness.incidents[0]!.telegraph).toEqual({ proof: 'violated', by: 'sight', ticks: 4 })
      if (mode === 'pit') {
        using folder = project()
        const written = writePlaytestReport(folder.path, 'audit', report, evidence)
        for (const [index, item] of written.findings.entries()) {
          const file = readFileSync(join(folder.path, 'audit', item.play!), 'utf8')
          expect(JSON.parse(file)).toEqual(evidence.get(report.findings[index]!))
        }
        expect(fairness.incidents[0]!.escape).toEqual({
          proof: 'violated',
          clean: true,
          tried: 180,
          survived: 0,
          lastEscapeTick: null,
        })
      }
      if (mode === 'eaten') expect(fairness.incidents.some((item) => item.input.cause === 'eaten')).toBe(true)
      for (const finding of report.findings) {
        expect(finding.tick).toBe(0)
        const play = evidence.get(finding)!
        expect(play.end.tick).toBe(120)
        expect(core.replayPlay(lab.game, play, lab.scout).same).toBe(true)
      }
    },
    120_000,
  )
}

type Scenario = {
  warning?: number
  deadline?: number
  press?: number
  dirty?: boolean
  distance?: number
  repeat?: boolean
}
function inspect({ warning, deadline = 179, press, dirty, distance, repeat }: Scenario) {
  const game: core.Game<{ pressed: number }> = {
    init: () => ({ pressed: 0 }),
    update(state, _inputs, simulation) {
      const tick = core.gameTick(simulation) + 1
      if (core.wasPressed(simulation, 'jump')) state.game.pressed = tick
      if ((warning && tick === 180 - warning) || (repeat && tick === 55)) core.playSound(simulation, 'alarm')
      if (tick === 180 && (!state.game.pressed || state.game.pressed > deadline)) core.lose(simulation)
      return state
    },
  }
  using lab = createLab(game, {
    vitality: ({ tick }) => (dirty && tick >= 35 ? 0.9 : 1),
    place: () => ({ position2D: { x: 0, y: 0 } }),
    hazards: () => (distance === undefined ? [] : [{ id: 'shot', position2D: { x: distance, y: 0 }, radius: 10 }]),
  })
  const play = playOf(
    runTimeline(lab, { seed: 17, players: 1, ticks: 180 }, ({ tick }) =>
      press && tick + 1 >= press ? [{ down: ['jump'], sticks: {} }] : [],
    ),
  )
  const result = runFairness(lab, { ...options, actions: { sticks: [], buttons: ['jump'] }, play })
  for (const [finding, recording] of result.evidence) {
    expect(finding.tick).toBe(core.ticksPerSecond)
    expect(recording.end.tick).toBe(180)
    expect(core.replayPlay(lab.game, recording, lab.scout).same).toBe(true)
  }
  return { incident: result.fairness.incidents[0]!, findings: result.report.findings }
}

test('telegraphs distinguish tight, timely, absent and repeated cues', () => {
  for (const warning of [15, 17]) {
    const { incident, findings } = inspect({ warning })
    expect(incident.telegraph).toEqual({ proof: 'violated', ticks: warning, by: 'cue' })
    expect(findings[0]).toMatchObject({ id: 'tight-telegraph', level: 'warn' })
  }
  expect(inspect({ warning: 18 }).incident.telegraph.proof).toBe('proven')
  expect(inspect({ warning: 14 }).findings[0]).toMatchObject({ id: 'no-telegraph', level: 'fail' })
  expect(inspect({ warning: 30, repeat: true }).incident.telegraph.by).toBe('none')
  const unknown = inspect({})
  expect(unknown.incident.telegraph.proof).toBe('unproven')
  expect(unknown.findings).toMatchObject([{ id: 'telegraph-unproven', level: 'note' }])
})

test('the last safe start needs another 18 ticks of warning', () => {
  const early = inspect({ deadline: 145, warning: 66 })
  expect(early.incident.escape).toMatchObject({ proof: 'proven', lastEscapeTick: 132 })
  expect(early.findings).toMatchObject([{ id: 'committed-early', level: 'note' }])
  const late = inspect({ deadline: 145, warning: 65 })
  expect(late.incident.escape).toMatchObject({ proof: 'violated', lastEscapeTick: 132 })
  expect(late.findings[0]).toMatchObject({ id: 'late-warning', level: 'fail' })
})

test('a small vitality drop before the fork leaves an inescapable incident unproven', () => {
  const { incident, findings } = inspect({ deadline: 0, warning: 40, dirty: true })
  expect(incident.escape).toMatchObject({ proof: 'unproven', clean: false, lastEscapeTick: null })
  expect(findings).toEqual([])
})

test('moving a held press earlier identifies the minimum missing input buffer', () => {
  for (const earlier of [1, 3, 4, 6]) {
    const { incident, findings } = inspect({ deadline: 177 - earlier, press: 177, warning: 40 })
    expect(incident.input).toEqual({
      proof: 'violated',
      cause: 'no-buffer',
      action: 'jump',
      pressedTicksBefore: 3,
      neededTicksEarlier: earlier,
    })
    expect(findings[0]).toMatchObject({ id: 'missing-input-buffer', level: earlier <= 3 ? 'fail' : 'warn' })
  }
})

test('hitbox lies require a recent evasive edge and more than 10 percent excess distance', () => {
  const scenario = { deadline: 150, press: 171, distance: 12 }
  const { incident, findings } = inspect(scenario)
  expect(incident.input).toMatchObject({ proof: 'violated', cause: 'hitbox', pressedTicksBefore: 9 })
  expect(findings.some((item) => item.id === 'hitbox-lie' && item.level === 'fail')).toBe(true)
  expect(inspect({ ...scenario, distance: 11 }).incident.input.proof).toBe('proven')
  expect(inspect({ ...scenario, press: 170 }).incident.input.proof).toBe('proven')
})

test('one cheap hit in four warns without an aggregate failure', () => {
  const game: core.Game<{ safe: boolean }> = {
    init: () => ({ safe: false }),
    update(state, _inputs, simulation) {
      const tick = core.gameTick(simulation) + 1
      if (core.wasPressed(simulation, 'jump')) state.game.safe = true
      if (tick % 150 === 0 && !state.game.safe) core.hitFlash(simulation, 0.75)
      return state
    },
  }
  using lab = createLab(game, {
    place: () => ({ position2D: { x: 0, y: 0 } }),
    hazards: ({ tick }) => [{ id: 'shot', position2D: { x: 0, y: 0 }, radius: 1, visible: tick >= 135 }],
  })
  const play = playOf(runTimeline(lab, { seed: 1, players: 1, ticks: 600 }))
  const { report, fairness, evidence } = runFairness(lab, {
    ...options,
    actions: { sticks: [], buttons: ['jump'] },
    play,
  })
  expect(fairness.incidents).toHaveLength(4)
  expect(fairness.cheapRate).toBe(0.25)
  expect(report.findings).toMatchObject([{ id: 'tight-telegraph', level: 'warn', tick: 30 }])
  const example = evidence.get(report.findings[0]!)!
  expect(example.end.tick).toBe(150)
  expect(core.replayPlay(lab.game, example, lab.scout).same).toBe(true)
})

function project() {
  const root = join(import.meta.dirname, '../../../../../dist/automata-tests')
  mkdirSync(root, { recursive: true })
  const folder = mkdtempDisposableSync(join(root, 'ambush-'))
  cpSync(join(import.meta.dirname, '../../fixtures/playtest/ambush'), folder.path, { recursive: true })
  renameSync(join(folder.path, 'public/manifest.json'), join(folder.path, 'public/automata.json'))
  const modules = join(folder.path, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../../core'), join(modules, 'core'), 'junction')
  return folder
}

test('playtest fairness inspects a recorded incident and writes replay evidence', async () => {
  using folder = project()
  rmSync(join(folder.path, 'src/playtest.ts'))
  using lab = await openLab(folder.path)
  const seeded = runFairness(lab, options)
  expect(seeded.report.coverage.seedsFinished).toBe(12)
  expect(seeded.report.findings.some((finding) => finding.id === 'no-telegraph')).toBe(true)
  expect(seeded.fairness.incidents.every((item) => item.telegraph.by === 'none')).toBe(true)
  const play = writeShot(folder.path, lab)
  const binary = join(import.meta.dirname, '../../../dist/bin.js')
  const result = spawnSync(
    'node',
    [binary, 'playtest', 'fairness', '--play', 'shot.json', '--tick', '120', '--output', 'audit'],
    { cwd: folder.path, encoding: 'utf8' },
  )
  expect(result.status).toBe(1)
  expect(result.stdout + result.stderr).toContain('no-telegraph')
  const read = (file: string) => readFileSync(join(folder.path, 'audit', file), 'utf8')
  const report = JSON.parse(read('report.json'))
  expect(report.run).toMatchObject({ seeds: [27], players: 1, seconds: 2 })
  expect(report.results.fairness.incidents[0].telegraph).toEqual({ proof: 'violated', by: 'none', ticks: 0 })
  expect(read('report.md')).toContain('no-telegraph')
  expect(JSON.parse(read(report.findings[0].play))).toEqual(play)
}, 30000)

function writeShot(path: string, lab: Lab) {
  const play = playOf(runTimeline(lab, { seed: 27, players: 1, ticks: 120 }))
  writeFileSync(join(path, 'shot.json'), JSON.stringify(play))
  return play
}

test('playtest fairness: command line inspects a recorded incident, rejects bare --tick and exits one', async () => {
  using folder = project()
  using lab = await openLab(folder.path)
  writeShot(folder.path, lab)
  const result = await cli(folder.path, [
    'playtest',
    'fairness',
    '--play',
    'shot.json',
    '--tick',
    '120',
    '--output',
    'audit',
  ])
  expect(result.code).toBe(1)
  expect(result.said).toContain('no-telegraph')
  const report = JSON.parse(readFileSync(join(folder.path, 'audit/report.json'), 'utf8'))
  expect(report.results.fairness.incidents[0].telegraph).toEqual({ proof: 'violated', by: 'sight', ticks: 4 })
  const bare = await cli(folder.path, ['playtest', 'fairness', '--tick', '120'])
  expect(bare.code).toBe(1)
  expect(bare.said).toContain('Choose a tick within a recorded play.')
}, 30000)

test('playtest fairness: MCP returns the written report for a recorded play and tick filter', async () => {
  using folder = project()
  rmSync(join(folder.path, 'src/playtest.ts'))
  using lab = await openLab(folder.path)
  writeShot(folder.path, lab)
  const filtered = await mcp(folder.path, 'playtest_fairness', { play: 'shot.json', tick: 119 })
  expect(filtered.error).toBe(false)
  const written = readFileSync(join(folder.path, 'playtests/report.json'), 'utf8')
  expect(JSON.parse(written).results.fairness).toEqual({ incidents: [], cheapRate: 0 })
  expect(filtered.said).toContain(written.trimEnd())
}, 30000)

test('a named start preserves the replay prefix and the clock stops between complete seeds', async () => {
  using folder = project()
  using lab = await openLab(folder.path)
  const play = playOf(runTimeline(lab, { seed: 88, players: 1, ticks: 23 }))
  mkdirSync(join(folder.path, 'tests/states'), { recursive: true })
  writeFileSync(join(folder.path, 'walk.json'), JSON.stringify(play))
  const state = { format: 1, kind: 'testState', id: 'cut', label: 'Cut', from: { play: 'walk.json', tick: 23 } }
  writeFileSync(join(folder.path, 'tests/states/cut.json'), JSON.stringify(state))
  const command = playtestCommands.find((one) => one.name === 'playtest fairness')!
  async function run(output: string) {
    let time = 0
    const settings = command.input.parse({ state: 'cut', seeds: '4,7,9', seconds: 2, budget: 1, output })
    const result = await command.run(settings, { cwd: folder.path, env: {}, say() {} }, () => time++ * 1000)
    if (!result.ok && result.problems.some((problem) => !problem.file.endsWith('report.json')))
      throw Error(JSON.stringify(result.problems))
    const read = (path: string) => readFileSync(join(folder.path, output, path), 'utf8')
    const report = JSON.parse(read('report.json'))
    expect(report.coverage).toMatchObject({ seedsFinished: 1, stoppedEarly: true })
    expect(report.run).toMatchObject({ seeds: [4, 7, 9], state: 'cut' })
    expect(result.ok).toBe(false)
    const evidence = read(report.findings[0].play)
    expect(JSON.parse(evidence).seed).toBe(88)
    expect(core.replayPlay(lab.game, JSON.parse(evidence), lab.scout).same).toBe(true)
    return [read('report.json'), read('report.md'), evidence]
  }
  expect(await run('one')).toEqual(await run('two'))
}, 30000)
