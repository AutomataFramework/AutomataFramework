import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  readdirSync,
  readFileSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import * as core from '@automataframework/core'
import { create } from '../../../../create-automata/src/index.ts'
import type { PlaytestPack } from '../../../../shell/src/playtest/pack.ts'
import { recorder } from '../../../../shell/src/playtest/recorder.ts'
import { playtestCommands } from '../../../src/playtest/commands/commands.ts'
import { openLab, type Lab } from '../../../src/playtest/timeline.ts'
import { cli, mcp } from '../../lib/tools.ts'

const packages = join(import.meta.dirname, '../../../..')
const root = join(packages, '../dist/automata-tests')
const file = 'run.playtest.json'
mkdirSync(root, { recursive: true })

function project(game: 'ambush' | 'starter' | 'test-game' = 'ambush') {
  const folder = mkdtempDisposableSync(join(root, 'packs-'))
  if (game === 'starter') create(folder.path, join(packages, 'create-automata/template'), '0.0.1')
  else if (game === 'test-game') {
    for (const section of ['public', 'src'])
      cpSync(join(packages, 'shell/tests/fixtures/test-game', section), join(folder.path, section), { recursive: true })
    cpSync(join(import.meta.dirname, '../../fixtures/playtest/saved.playtest.json'), join(folder.path, file))
  } else {
    cpSync(join(import.meta.dirname, '../../fixtures/playtest/ambush'), folder.path, { recursive: true })
    renameSync(join(folder.path, 'public/manifest.json'), join(folder.path, 'public/automata.json'))
  }
  const modules = join(folder.path, 'node_modules')
  mkdirSync(join(modules, '@automataframework'), { recursive: true })
  for (const name of ['core', '2d', 'tools', 'shell', 'extensions'])
    symlinkSync(join(packages, name), join(modules, '@automataframework', name), 'junction')
  symlinkSync(join(packages, 'shell/node_modules/vite'), join(modules, 'vite'), 'junction')
  return folder
}

function session(lab: Lab, seed = 27) {
  const data: PlaytestPack = {
    format: 1,
    kind: 'playtestPack',
    ...lab.about,
    size: { width: 360, height: 640, touch: true },
    actions: [],
    attempts: [],
  }
  let time = 0
  let state = core.newState(lab.game, { seed, players: 1 }, lab.main)
  const saved = recorder(
    data,
    () => core.hashState(state),
    () => time,
    () => state,
  )
  function play(first: number, input: (tick: number) => core.PlayerInput, delay = 0) {
    state = core.newState(lab.game, { seed, players: 1 }, lab.main)
    while (state.tick < first) state = core.step(lab.game, state, [])
    saved.tap.begin(state)
    time += delay
    while (!state.outcome && state.tick < 180) {
      const inputs = [input(state.tick)]
      saved.tap.step(inputs, state.tick)
      state = core.step(lab.game, state, inputs)
      time += 100
    }
    if (state.outcome) saved.tap.ended(state.outcome)
    return core.hashState(state)
  }
  return { ...saved, play }
}

const idle = () => ({ down: [], sticks: {} })
const read = (cwd: string, path: string) => readFileSync(join(cwd, path), 'utf8')
const report = (cwd: string) => JSON.parse(read(cwd, 'playtests/report.json'))

test('V-8 accepts the loss and retry win downloaded from the V-6 Save button', async () => {
  using folder = project('test-game')
  const args = ['playtest', 'fairness', '--pack', file]
  const loss = await cli(folder.path, [...args, '--attempt', '1'])
  expect(loss.said).toContain('unavoidable-trap')
  expect(report(folder.path).coverage.ticksPlayed).toBe(360)
  const win = await cli(folder.path, [...args, '--attempt', '2'])
  expect(win.code, win.said).toBe(0)
  expect(report(folder.path).coverage.ticksPlayed).toBe(122)
}, 30000)

test('V-8 replays Save packs from start and a gzip checkpoint and proves every incident', async () => {
  using folder = project()
  const cwd = folder.path
  using lab = await openLab(cwd)
  const recording = session(lab)
  const loss = recording.play(0, (tick) => ({
    down: tick < 2 ? ['jump'] : [],
    sticks: { move: tick < 3 ? [1, 0] : [0.375, -0.25] },
  }))
  const win = recording.play(60, (tick) => ({ down: tick === 115 ? ['jump'] : [], sticks: {} }))
  const pack = recording.pack()
  expect(pack.attempts).toMatchObject([
    { from: 'start', end: { hash: loss, outcome: 'lose' } },
    { from: 'state', end: { hash: win, outcome: 'win' } },
  ])
  expect(JSON.parse(gunzipSync(Buffer.from(pack.attempts[1]!.state!, 'base64')).toString()).tick).toBe(60)
  writeFileSync(join(cwd, file), JSON.stringify(pack))
  const result = await cli(cwd, ['playtest', 'fairness', '--pack', file, '--attempt', '1'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('no-telegraph')
  const { results, findings } = report(cwd)
  expect(results.fairness.incidents.map((entry: { kind: string }) => entry.kind)).toEqual(['death', 'loss'])
  for (const incident of results.fairness.incidents)
    expect(incident).toMatchObject({
      tick: 120,
      telegraph: { proof: 'violated' },
      escape: { proof: 'proven' },
      input: { proof: 'proven' },
    })
  const example: core.Play = JSON.parse(read(cwd, 'playtests/' + findings[0].play))
  expect(example.end.hash).toBe(loss)
  expect(example.runs[0]![1][0]!.sticks.move).toEqual([1, 0])
  expect(example.runs.at(-1)![1][0]!.sticks.move).toEqual([0.375, -0.25])
  expect(core.replayPlay(lab.game, example, lab.scout).same).toBe(true)
  expect((await mcp(cwd, 'playtest_fairness', { pack: file })).error).toBe(false)
  expect(report(cwd).coverage.ticksPlayed).toBe(120)
  expect(report(cwd).results.fairness.incidents).toEqual([])
}, 30000)

test('V-8 refuses a changed end hash before reading any probe or writing a report', async () => {
  using folder = project()
  const cwd = folder.path
  using lab = await openLab(cwd)
  const recording = session(lab)
  recording.play(0, idle)
  const pack = recording.pack()
  pack.build = 'previous'
  pack.attempts[0]!.end.hash = 'changed'
  writeFileSync(join(cwd, file), JSON.stringify(pack))
  writeFileSync(join(cwd, 'src/playtest.ts'), "export const probe = { progress() { throw Error('analysed') } }")
  const command = playtestCommands.find((one) => one.name === 'playtest fairness')!
  const result = await command.run(command.input.parse({ pack: file }), { cwd, env: {}, say() {} }, () => 0)
  expect(result).toMatchObject({
    ok: false,
    problems: [{ message: `This pack was recorded on build previous, and this is build ${lab.about.build}` }],
  })
  expect(existsSync(join(cwd, 'playtests'))).toBe(false)
})

test('a trimmed analog trace replays a held jump without an extra press at the checkpoint', async () => {
  using folder = project()
  using lab = await openLab(folder.path)
  const recording = session(lab)
  recording.play(0, (tick) => {
    const vector: [number, number] = [(tick + 1) / 127, (tick + 2) / 129]
    return { down: ['jump'], sticks: { move: vector, aim: vector, pointer: vector } }
  })
  const pack = recording.pack()
  expect(pack.attempts[0]!.from).toBe('state')
  expect(pack.attempts[0]!.runs!.length).toBeLessThan(120)
  writeFileSync(join(folder.path, file), JSON.stringify(pack))
  const result = await cli(folder.path, ['playtest', 'fairness', '--pack', file])
  expect(result.said).toContain('no-telegraph')
  const written = report(folder.path)
  expect(written.coverage.ticksPlayed).toBe(pack.attempts[0]!.runs!.length)
  expect(written.findings[0].evidence).toMatchObject({ pack: file, attempt: 1, incidentTick: 120 })
  expect(written.findings[0].play).toBeUndefined()
}, 30000)

test('playtest humans: command line reports four signals from ten packs and exits one', async () => {
  using folder = project()
  using lab = await openLab(folder.path)
  const directory = join(folder.path, 'playtests/packs')
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, 'other.json'), 'ignored')
  for (let seed = 1; seed <= 10; seed++) {
    const recording = session(lab, seed)
    recording.play(0, idle)
    recording.play(0, idle, seed <= 5 ? 2400 : 2800)
    recording.quit()
    const pack = recording.pack()
    delete pack.attempts[0]!.runs
    writeFileSync(join(directory, seed + '.playtest.json'), JSON.stringify(pack))
  }
  const result = await cli(folder.path, ['playtest', 'humans'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('fail quit-after-death')
  const written = report(folder.path)
  expect(written.results.humans).toMatchObject({
    packs: 10,
    losses: 20,
    medianRestartMilliseconds: 2600,
    quitShare: 0.5,
    firstClearRate: 0,
    retryClearRate: 0,
  })
  expect(written.findings).toMatchObject([
    { id: 'slow-to-retry', level: 'warn' },
    { id: 'quit-after-death', level: 'fail' },
    { id: 'confusion-spot', level: 'warn', tick: 0, evidence: { packs: 10 } },
    { id: 'no-learning', level: 'warn' },
  ])
  expect(read(folder.path, 'playtests/report.md')).toContain('confusion-spot')
}, 30000)

test('playtest humans: MCP counts distinct packs and respects inclusive safe thresholds', async () => {
  using folder = project()
  using lab = await openLab(folder.path)
  const recording = session(lab)
  for (let index = 0; index < 5; index++) {
    recording.play(0, idle, 2500)
    if (index < 2) recording.quit()
  }
  const pack = recording.pack()
  mkdirSync(join(folder.path, 'sessions'))
  writeFileSync(join(folder.path, 'sessions', file), JSON.stringify(pack))
  const command = playtestCommands.find((one) => one.name === 'playtest humans')!
  const result = await mcp(folder.path, command.tool, { packs: 'sessions', output: 'audit' })
  expect(result.error).toBe(false)
  const written = JSON.parse(read(folder.path, 'audit/report.json'))
  expect(written.results.humans).toMatchObject({ medianRestartMilliseconds: 2500, quitShare: 0.4 })
  expect(written.findings).toEqual([])
})

function chunks(cwd: string, folder: string) {
  const assets = join(cwd, folder, 'assets')
  return readdirSync(assets).filter((name) => name.endsWith('.js') && read(assets, name).includes('confusionPauses'))
}

test('playtest build: command line includes the recorder only in dist-playtest', async () => {
  using folder = project('starter')
  const cwd = folder.path
  const before = process.env.AUTOMATA_PLAYTEST
  const result = await cli(cwd, ['playtest', 'build'], { AUTOMATA_PLAYTEST: '0' })
  expect(result.code, result.said).toBe(0)
  expect(process.env.AUTOMATA_PLAYTEST).toBe(before)
  expect(chunks(cwd, 'dist-playtest')).toEqual([expect.stringMatching(/^recorder-/)])
  execFileSync('node', ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error'], {
    cwd,
    env: { ...process.env, AUTOMATA_PLAYTEST: '0' },
  })
  expect(chunks(cwd, 'dist')).toEqual([])
  execFileSync('node', [join(packages, 'tools/dist/bin.js'), 'export', 'web'], {
    cwd,
    env: { ...process.env, AUTOMATA_PLAYTEST: '1' },
  })
  expect(chunks(cwd, 'dist/web')).toEqual([])
}, 90000)

test('playtest build: MCP builds the starter and explains how to enable Save', async () => {
  using folder = project('starter')
  const command = playtestCommands.find((one) => one.name === 'playtest build')!
  const result = await mcp(folder.path, command.tool)
  expect(result.error, result.said).toBe(false)
  expect(result.said).toContain('?playtest=1')
  expect(chunks(folder.path, 'dist-playtest')).toHaveLength(1)
}, 30000)
