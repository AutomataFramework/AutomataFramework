import { expect, test } from 'bun:test'
import { cpSync, mkdirSync, mkdtempDisposableSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as core from '@automataframework/core'
import type { BeatChannel } from '../../../src/playtest/observe.ts'
import {
  describeReadings,
  type PlaytestThresholds,
  readProbe,
  type PlaytestProbe,
} from '../../../src/playtest/probe.ts'
import {
  formatReportMarkdown,
  type Finding,
  type PlaytestReport,
  writePlaytestReport,
} from '../../../src/playtest/report.ts'
import {
  createLab,
  drainBeats,
  forkAt,
  openLab,
  playOf,
  runTimeline,
  type Policy,
  type PolicyView,
  type Lookahead,
  type Timeline,
} from '../../../src/playtest/timeline.ts'
import * as ambush from '../../fixtures/playtest/ambush/src/game.ts'
import { probe as ambushProbe } from '../../fixtures/playtest/ambush/src/playtest.ts'
import * as orchard from '../../fixtures/playtest/orchard/src/game.ts'
import { probe as orchardProbe } from '../../fixtures/playtest/orchard/src/playtest.ts'
import * as turret from '../../fixtures/playtest/turret/src/game.ts'
import { probe as turretProbe } from '../../fixtures/playtest/turret/src/playtest.ts'
import * as hallway from '../../fixtures/playtest/hallway/src/game.ts'
import { probe as hallwayProbe } from '../../fixtures/playtest/hallway/src/playtest.ts'

const start = { seed: 7, players: 1 }
const input = (x = 0, y = 0, ...down: string[]): core.Inputs => [{ down, sticks: { move: [x, y] } }]
const jump = () => input(0, 0, 'jump')
const right = () => input(1)
const alternate = ({ tick }: PolicyView) => (tick % 2 ? right() : [])
const fire = () => input(0, 0, 'fire')
const dodge = ({ tick }: PolicyView) => (tick === 115 ? jump() : [])
const forecast = (lookahead: Lookahead) => lookahead([jump(), right()])

function project(fixture: string) {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'playtest-'))
  cpSync(join(import.meta.dirname, '../../fixtures', fixture), folder.path, { recursive: true })
  renameSync(join(folder.path, 'public/manifest.json'), join(folder.path, 'public/automata.json'))
  const modules = join(folder.path, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  for (const name of ['core', 'physics'])
    symlinkSync(join(import.meta.dirname, '../../../..', name), join(modules, name), 'junction')
  return folder
}

test('V-1 replays full and partial plays and isolates every scout branch', () => {
  const game: core.Game<{ score: number }> = {
    init: () => ({ score: 0 }),
    update(state, _inputs, simulation) {
      if (core.wasPressed(simulation, 'jump')) state.game.score += core.randomInteger(state, 1, 10)
      state.game.score += core.stick(simulation, 'move')[0]
      core.hitMark(simulation, { x: state.game.score, y: 0 })
      return state
    },
  }
  using lab = createLab(game)
  const timeline = runTimeline(lab, { ...start, ticks: 250 }, ({ tick, lookahead }) => {
    if (tick === 65) {
      const expected = forecast(lookahead)
      expect(expected[0]?.beats[0]?.channel).toBe('hit')
      expect(forecast(lookahead)).toEqual(expected)
    }
    return tick % 7 === 0 ? jump() : right()
  })
  const main = core.simulationOf(lab.main)!
  const hash = core.hashState(main.state)
  expect(hash).toBe(timeline.round.end!.hash)
  expect(timeline.frames.at(-1)!.reward).toBe(250)
  for (const tick of [undefined, 0, 60, 187]) {
    using host = core.createSimulationHost()
    const play = playOf(timeline, tick)
    const replay = core.replayPlay(lab.game, play, host)
    expect(replay.same).toBe(true)
    expect(replay.hash).toBe(timeline.hashes[tick ?? 250]!)
  }
  for (const tick of [0, 59, 60, 67, 119]) {
    const fork = forkAt(lab, timeline, tick)
    expect(drainBeats(lab.scout)).toEqual([])
    expect(core.hashState(fork.state)).toBe(timeline.hashes[tick]!)
    for (const frame of timeline.frames.slice(tick, tick + 120)) {
      expect(fork.step(frame.inputs)).toEqual(frame)
      expect(core.hashState(main.state)).toBe(hash)
    }
    expect(core.hashState(fork.state)).toBe(timeline.hashes[tick + 120]!)
    core.playSound(core.simulationOf(lab.scout)!, 'leftover')
  }
  forkAt(lab, timeline, 6)
  expect(drainBeats(lab.scout)).toEqual([])
})

test('V-2 reports and replay evidence are byte identical and stay inside the game', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'reports-'))
  using outside = mkdtempDisposableSync(join(tmpdir(), 'outside-'))
  using lab = createLab(ambush.game, ambushProbe)
  const timeline = runTimeline(lab, { ...start, ticks: 150 })
  const finding: Finding = {
    id: 'unseen',
    test: 'fairness',
    level: 'fail',
    seed: 7,
    tick: 120,
    persona: 'passive',
    evidence: { ticks: 6 },
    fix: 'Show the shot sooner.',
  }
  const report: PlaytestReport = {
    format: 1,
    kind: 'playtestReport',
    game: 'ambush',
    build: 'example',
    run: { seeds: [7], players: 1, seconds: 3 },
    readings: describeReadings(lab.probe),
    results: {},
    findings: [finding],
    coverage: { ticksPlayed: 120, seedsFinished: 1, stoppedEarly: false },
  }
  const evidence = new Map([[finding, playOf(timeline)]])
  const write = (output: string) => writePlaytestReport(folder.path, output, report, evidence)
  const read = (file: string) => readFileSync(join(folder.path, 'out', file), 'utf8')
  const path = 'evidence/unseen-7-120.json'
  const bytes = () => ['report.json', 'report.md', path].map(read)
  write('out')
  const first = bytes()
  write('out')
  expect(bytes()).toEqual(first)
  expect(read('report.md')).toContain(path)
  expect(read('report.md')).toBe(formatReportMarkdown(JSON.parse(read('report.json'))))
  expect(core.replayPlay(lab.game, JSON.parse(read(path)), lab.scout).same).toBe(true)
  expect(() => write('../escape')).toThrow('inside')
  symlinkSync(outside.path, join(folder.path, 'link'), 'junction')
  expect(() => write('link/out')).toThrow('link')
  finding.id = '../escape'
  expect(() => write('out')).toThrow('id')
})

function request(simulation: core.Simulation) {
  core.hitFlash(simulation, 0.5)
  core.playSound(simulation, 'alarm', { position3D: { x: 1, y: 2, z: 3 } })
  core.buzz(simulation, 12)
  core.popup(simulation, 'danger')
}
const plain: core.Game<number> = {
  init: () => 0,
  update(state, _inputs, simulation) {
    request(simulation)
    return state
  },
}
const definition = core.defineGame({
  start: () => ({}),
  update(_game, simulation) {
    request(simulation)
  },
})

function checkEffects<GameState>(name: string, game: core.Playable<GameState>) {
  test(`I4 headless ${name} keeps all four request queues until drained`, () => {
    using host = core.createSimulationHost()
    core.step(game, core.newState(game, start, host), [])
    const simulation = core.simulationOf(host)
    expect(core.takeFeedback(simulation)).toEqual([{ type: 'flash', strength: 0.5 }])
    expect(core.takeSounds(simulation).map((sound) => sound.id)).toEqual(['alarm'])
    expect(core.takeBuzzes(simulation)).toEqual([12])
    expect(core.takePopups(simulation)).toEqual(['danger'])
    expect(drainBeats(host)).toEqual([])
  })
}

checkEffects('Game', plain)
checkEffects('GameDefinition', definition)

test('I5 independently loaded physics worlds restore from a memento and advance separately', async () => {
  using folder = project('runner/physics-3d')
  using lab = await openLab(folder.path)
  const timeline = runTimeline(lab, { ...start, ticks: 200 })
  const main = core.simulationOf(lab.main)!
  const scout = core.simulationOf(lab.scout)!
  expect(main.plan).not.toBe(scout.plan)
  expect(scout.game).toEqual({ height: 2 })
  expect((main.game as { height: number }).height).toBeLessThan(2)
  const hash = core.hashState(main.state)
  for (const tick of [60, 73, 0]) {
    const fork = forkAt(lab, timeline, tick)
    expect(core.hashState(fork.state)).toBe(timeline.hashes[tick]!)
    for (const frame of timeline.frames.slice(tick, tick + 120)) fork.step(frame.inputs)
    expect(core.hashState(fork.state)).toBe(timeline.hashes[tick + 120]!)
    expect(core.hashState(main.state)).toBe(hash)
  }
}, 30000)

test('readings distinguish missing geometry, defaults and explicit probes', () => {
  expect(describeReadings()).toEqual({
    progress: 'fallback',
    vitality: 'fallback',
    reward: 'fallback',
    place: 'missing',
    hazards: 'fallback',
    risks: 'missing',
    view2D: 'missing',
    evasive: 'fallback',
  })
  expect(describeReadings(readProbe(ambushProbe)).place).toBe('probe')
  for (const probe of [null, [], { progress: 7 }, { evasive: [2] }, { thresholds: { hitFlash: -1 } }])
    expect(() => readProbe(probe)).toThrow()
})

test('fallback readings count discrete leaves and incident beats once', () => {
  const game: core.Game<{ nested: { position: number; score: number; ready: boolean; name: string } }> = {
    init: () => ({ nested: { position: 0, score: 0, ready: false, name: '' } }),
    update(state, _inputs, simulation) {
      const nested = state.game.nested
      nested.position += 0.25
      nested.score++
      nested.ready = true
      nested.name = 'ready'
      request(simulation)
      core.feedback(simulation, { type: 'hud', name: 'score' })
      core.feedback(simulation, { type: 'screen', id: 'menu', open: 'menu' })
      core.fade(simulation, 1, 2, 3, 4)
      if (nested.score === 4) core.win(simulation)
      return state
    },
  }
  using lab = createLab(game)
  const { frames, incidents } = runTimeline(lab, { ...start, ticks: 6 })
  expect(frames.map((frame) => frame.changes)).toEqual([3, 1, 1, 1])
  expect(frames.map((frame) => frame.reward)).toEqual([3, 4, 5, 6])
  expect(frames.map((frame) => frame.progress)).toEqual([0, 0, 0, 1])
  const channels: BeatChannel[] = ['flash', 'sound', 'buzz', 'popup']
  expect(frames[0]!.beats.map((beat) => beat.channel)).toEqual(channels)
  expect(frames[0]!.beats[1]?.position3D).toEqual({ x: 1, y: 2, z: 3 })
  expect(frames[0]!.vitality).toBeCloseTo(0.66)
  expect(frames.at(-1)!.vitality).toBe(0)
  expect(incidents.map((item) => item.kind)).toEqual(['hit', 'hit', 'hit', 'hit'])
})

test.each(['ambush', 'orchard', 'turret', 'hallway'])('opens the %s game and its separate probe', async (name) => {
  using folder = project('playtest/' + name)
  using lab = await openLab(folder.path)
  expect(lab.about.game).toBe(name)
  expect(describeReadings(lab.probe).reward).toBe('probe')
  expect(runTimeline(lab, { ...start, ticks: 1 }).frames[0]?.place).toBeDefined()
})

function run<GameState>(
  game: core.Game<GameState>,
  probe: PlaytestProbe<GameState>,
  ticks: number,
  policy?: Policy<GameState>,
): Timeline {
  using lab = createLab(game, probe)
  const timeline = runTimeline(lab, { ...start, ticks }, policy)
  expect(timeline.frames.length).toBeGreaterThan(0)
  expect(
    timeline.frames.every((frame) =>
      [frame.vitality, frame.progress, frame.reward, frame.place?.position2D.x, frame.place?.position2D.y].every(
        Number.isFinite,
      ),
    ),
  ).toBe(true)
  expect(
    timeline.incidents.every((item) => item.tick > 0 && item.tick <= timeline.round.last && item.player === 0),
  ).toBe(true)
  return timeline
}

test('ambush distinguishes a hidden shot, closing walls, a lost press and a fair jump', () => {
  const sniper = run(ambush.game, ambushProbe, 180, ({ tick, game }) => {
    const snapshot = { tick, game, seed: 7, outcome: null }
    if (tick === 113) expect(ambushProbe.hazards!(snapshot)).toEqual([])
    if (tick === 114)
      expect(ambushProbe.hazards!(snapshot)[0]!.position2D.x).toBeGreaterThan(ambushProbe.view2D!(snapshot, 0).right)
    return []
  })
  expect(sniper.frames.slice(0, 119).flatMap((frame) => frame.beats)).toEqual([])
  expect(sniper.incidents.map((item) => item.kind)).toEqual(['death', 'loss'])
  for (const mode of ['pit', 'eaten'] as const) {
    const timeline = run(ambush.createGame(mode), ambushProbe, 180, dodge)
    expect(timeline.frames.at(-1)?.outcome).toBe('lose')
    expect(timeline.frames[115]?.beats.length).toBe(mode === 'pit' ? 1 : 0)
  }
  const fair = run(ambush.createGame('fair'), ambushProbe, 180, dodge)
  expect(fair.frames[79]?.beats[0]?.id).toBe('warning')
  expect(fair.frames.at(-1)?.outcome).toBe('win')
})

test('orchard pays for idling, ignores contact, rolls a seeded score or rewards a timely dodge', () => {
  expect(run(orchard.game, orchardProbe, 90).frames.at(-1)?.reward).toBe(90)
  const chase = run(orchard.game, orchardProbe, 90, right)
  expect(chase.frames.at(-1)).toMatchObject({ reward: 45, outcome: 'lose' })
  expect(run(orchard.createGame('toothless'), orchardProbe, 180, right).incidents).toEqual([])
  const dice = orchard.createGame('dice')
  expect(run(dice, orchardProbe, 90, right).frames.map((frame) => frame.reward)).toEqual(
    run(dice, orchardProbe, 90).frames.map((frame) => frame.reward),
  )
  const healthy = orchard.createGame('healthy')
  const early = run(healthy, orchardProbe, 90, ({ tick }) => (tick === 85 ? jump() : right()))
  expect(early.frames.at(-1)).toMatchObject({ reward: 146, outcome: null })
  expect(run(healthy, orchardProbe, 90, ({ tick }) => (tick === 89 ? jump() : right())).frames.at(-1)?.outcome).toBe(
    'lose',
  )
})

test('turret rewards held fire or a safe corner, camps spawn or alternates flanks', () => {
  expect(run(turret.game, turretProbe, 180, fire).frames.at(-1)?.outcome).toBe('win')
  const corner = turret.createGame('corner')
  expect(run(corner, turretProbe, 180, () => input(-1, -1)).frames.at(-1)?.outcome).toBe('win')
  expect(run(corner, turretProbe, 180).frames.at(-1)?.outcome).toBe('lose')
  expect(run(turret.createGame('spawn'), turretProbe, 60).incidents[0]?.tick).toBe(30)
  const healthy = turret.createGame('healthy')
  expect(run(healthy, turretProbe, 360, fire).frames.at(-1)?.outcome).toBe('lose')
  expect(
    run(healthy, turretProbe, 360, ({ tick }) =>
      tick % 90 === 80 ? fire() : input(Math.floor(tick / 90) % 2 ? -1 : 1),
    ).frames.at(-1)?.outcome,
  ).toBe('win')
})

test('hallway separates quiet, relentless and recovering stretches', () => {
  const empty = run(hallway.game, hallwayProbe, 1200, right)
  expect(empty.frames.every((frame) => !frame.changes && !frame.beats.length)).toBe(true)
  expect(empty.frames.at(-1)?.place?.position2D.x).toBe(20)
  const relentless = run(hallway.createGame('relentless'), hallwayProbe, 3600)
  expect(relentless.incidents.map((item) => item.tick)).toEqual(
    Array.from({ length: 600 }, (_, index) => (index + 1) * 6),
  )
  const pulse = run(hallway.createGame('heartbeat'), hallwayProbe, 780)
  expect(pulse.incidents.map((item) => item.tick)).toEqual([60, 120, 180, 240, 300, 360, 420, 480, 780])
  expect(pulse.frames[480]?.vitality).toBe(1)
})

test('snowball leaves at least twenty seconds between the first deficit and loss', () => {
  for (const policy of [right, alternate, undefined]) {
    const snowball = run(hallway.createGame('snowball'), hallwayProbe, 3600, policy)
    const deficit = snowball.frames.find((frame) => frame.vitality < 0.5)
    expect(deficit?.tick).toBe(60)
    const last = snowball.frames.at(-1)!
    expect(last.outcome).toBe('lose')
    expect(last.tick - deficit!.tick).toBeGreaterThanOrEqual(1200)
    expect(last.tick).toBeLessThan(3600)
    if (policy === right) expect(last.tick).toBe(2118)
  }
})

test('undefined probe members and thresholds keep the default hit detection', () => {
  const probe = readProbe({ place: undefined, thresholds: { hitFlash: undefined } })
  using flash = createLab<number>(plain, probe)
  expect(runTimeline(flash, { ...start, ticks: 1 }).incidents).toEqual([{ tick: 1, kind: 'hit', player: 0 }])
  const drop = readProbe({ thresholds: { hitFlash: 0.8, vitalityDrop: undefined } })
  using health = createLab<number>(plain, { ...drop, vitality: ({ tick }) => (tick ? 0.75 : 1) })
  expect(runTimeline(health, { ...start, ticks: 1 }).incidents).toEqual([{ tick: 1, kind: 'hit', player: 0 }])
})

test('a custom flash cutoff leaves only the one-tick health drop', () => {
  const thresholds: PlaytestThresholds = { hitFlash: 0.8, vitalityDrop: 0.25 }
  using lab = createLab(plain, { thresholds, vitality: ({ tick }) => (tick < 2 ? 1 : 0.75) })
  expect(runTimeline(lab, { ...start, ticks: 3 }).incidents).toEqual([{ tick: 2, kind: 'hit', player: 0 }])
})

test('folder loading rejects a malformed probe before opening a second host', async () => {
  using folder = project('playtest/ambush')
  writeFileSync(join(folder.path, 'src/playtest.ts'), 'export const probe = { progress: true }')
  await expect(openLab(folder.path)).rejects.toThrow('probe.progress')
})

test('only a unique feel row identifies a sound event', async () => {
  using lab = createLab(plain)
  const rows = ['alarm', 'bell', 'bell'].map((id, index) => ({
    id: 'row-' + index,
    event: 'cue-' + index,
    sound: { id },
  }))
  const content = [{ id: 'feel', kind: 'feel', path: 'config/feel.json' }]
  const assets = ['alarm', 'bell'].map((id) => ({ id, kind: 'sound', path: id + '.wav' }))
  const manifest = {
    format: 2,
    id: 'alarm',
    name: 'Alarm',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    content,
    assets,
  }
  const loaded = await core.loadGame(
    async (path) =>
      JSON.stringify(path === 'automata.json' ? manifest : { format: 1, id: 'feel', kind: 'feel', entries: rows }),
    lab.main,
  )
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  core.newState(plain, start, lab.main)
  const simulation = core.simulationOf(lab.main)!
  core.playSound(simulation, 'alarm')
  core.playSound(simulation, 'bell')
  expect(drainBeats(lab.main).map((beat) => beat.feelEvent)).toEqual(['cue-0', undefined])
})
