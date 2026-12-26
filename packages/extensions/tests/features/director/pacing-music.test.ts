import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  gameTick,
  hashState,
  playMusic,
  restoreState,
  serialize,
  step,
  takeSounds,
  ticksPerSecond,
  Events,
  setQuality,
  defineGame,
  createRollbackSession,
  isDown,
  simulationOf,
} from '@automataframework/core'
import { directorModule, type DirectorFile, type DirectorFiles, type MusicFile } from '../../../src/entries/director.ts'

const pacing: NonNullable<DirectorFile['pacing']> = {
  quality: 'danger',
  raise: [{ id: 'impact', event: 'hit', amount: 2 }],
  fallPerSecond: ticksPerSecond / 4,
  restTicks: 3,
  bands: [
    { id: 'low', label: 'Low', from: 0, stayTicks: 2 },
    {
      id: 'peak',
      label: 'Peak',
      from: 0.75,
      stayTicks: 3,
      // oxlint-disable-next-line no-thenable -- band actions
      then: [{ id: 'count', type: 'addQuality', name: 'peaks', by: 1 }],
    },
  ],
}
const story: DirectorFile = { kind: 'director', format: 1, id: 'story', phases: [{ id: 'start' }] }
const music: MusicFile = {
  kind: 'music',
  format: 1,
  id: 'score',
  fadeSeconds: 4,
  states: [
    {
      id: 'river',
      layers: [
        { id: 'water', sound: 'waves' },
        { id: 'wind', sound: 'wind', quality: 'danger', from: 0, to: 2 },
      ],
    },
    { id: 'storm', fadeSeconds: 2, layers: [{ id: 'rain', sound: 'rain' }] },
    { id: 'home', fadeSeconds: 0, layers: [{ id: 'birds', sound: 'birds' }] },
  ],
}
async function open(files: DirectorFiles) {
  const director = directorModule(files)
  const { plan, content } = await createEngine().add(director).build()
  const game = createSimulation(plan, content, { players: 1, seed: 17 })
  function next() {
    step(game, [])
    return takeSounds(game)
  }
  const memory = () => game.shared(director.sequences.state).memory
  function phase(id: string) {
    director.rules.run(game, memory(), [{ type: 'custom', name: 'phase', params: { phase: id } }], {
      tick: gameTick(game),
    })
    return next()
  }
  return { game, director, memory, next, phase }
}

test('a band holds across crossings and peak rest suppresses hits even after a load', async () => {
  const { game, director, memory, next } = await open({ director: { ...story, pacing } })
  function turn(strength?: number) {
    if (strength !== undefined) game.trigger(Events.hit, { strength })
    next()
    return [director.tension(game), memory().qualities.peaks ?? 0]
  }
  expect(turn()).toEqual([0, 0])
  expect(turn(1)).toEqual([1, 0])
  expect(turn()).toEqual([0.75, 1])
  const saved = structuredClone(serialize(game))
  function finish() {
    expect(turn(1)).toEqual([0.5, 1])
    expect(turn(1)).toEqual([0.25, 1])
    expect(turn(1)).toEqual([0, 1])
    expect(turn(0.5)).toEqual([0.75, 1])
    expect(turn(1)).toEqual([1, 2])
    return hashState(game)
  }
  const end = finish()
  expect(restoreState(saved, game).ok).toBe(true)
  expect(finish()).toBe(end)
  game.destroy()
})

test('a non-finite hit strength raises tension like an omitted strength', async () => {
  const { game, director, next } = await open({ director: { ...story, pacing } })
  game.trigger(Events.hit, { strength: NaN })
  next()
  expect(director.tension(game)).toBe(1)
  game.destroy()
})

test('entering the only band at zero tension does not suppress the next hit', async () => {
  const single = { ...pacing, bands: [pacing.bands[0]!] }
  const { game, director, next } = await open({ director: { ...story, pacing: single } })
  next()
  expect(director.tension(game)).toBe(0)
  game.trigger(Events.hit, { strength: 0.5 })
  next()
  expect(director.tension(game)).toBe(0.75)
  game.destroy()
})

test('a late hit rolls back tension, band actions and rest to straight play', () => {
  const director = directorModule({ director: { ...story, pacing } })
  const game = defineGame({
    modules: [director],
    update(_, simulation) {
      if (isDown(simulation, 'hit', 1)) simulation.trigger(Events.hit, { strength: 1 })
    },
  })
  function play(late: boolean) {
    const idle = { down: [], sticks: {} }
    const remote = {
      type: 'inputs' as const,
      place: 1,
      from: 2,
      at: 0,
      list: [{ down: ['hit'], sticks: {} }, idle, idle, idle],
    }
    const session = createRollbackSession(game, { players: 2, seed: 12 }, { place: 0 })
    if (!late) session.receive(remote)
    for (let tick = 0; tick < 6; tick++) session.advance(() => idle)
    if (late) {
      session.receive(remote)
      session.advance()
      expect(session.rollbacks).toBe(1)
    }
    const simulation = simulationOf(session.context)!
    expect(simulation.shared(director.sequences.state).memory.qualities.peaks).toBe(1)
    const result = session.play()
    session.context.destroy()
    return result
  }
  expect(play(true)).toEqual(play(false))
})

test('the nearest phase wins until it releases the saved request and its layer gains', async () => {
  const { game, phase, next, memory } = await open({
    director: {
      ...story,
      phases: [
        { id: 'child', parent: 'parent' },
        { id: 'parent', music: 'storm' },
        { id: 'quiet', parent: 'parent', music: 'home' },
        { id: 'free' },
      ],
    },
    music,
  })
  setQuality(memory(), 'danger', 1)
  playMusic(game, 'river', { resume: true })
  expect(next()).toMatchObject([{ id: 'storm', options: { fadeSeconds: 2 } }])
  expect(phase('quiet')).toMatchObject([{ id: 'home', options: { fadeSeconds: 0 } }])
  const saved = structuredClone(serialize(game))
  const released = phase('free')
  expect(released).toEqual([
    {
      track: 'music',
      id: 'river',
      options: {
        fadeSeconds: 4,
        resume: true,
        layers: [
          { sound: 'waves', gain: 1 },
          { sound: 'wind', gain: 0.5 },
        ],
      },
    },
  ])
  expect(restoreState(saved, game).ok).toBe(true)
  expect(phase('free')).toEqual(released)
  game.destroy()
})

test('a requested cut is spent before phase music takes over, with or without a load', async () => {
  const { game, next, phase } = await open({
    director: { ...story, phases: [{ id: 'free' }, { id: 'boss', music: 'storm' }] },
    music,
  })
  playMusic(game, 'river', { fadeSeconds: 0 })
  expect(next()).toMatchObject([{ id: 'river', options: { fadeSeconds: 0 } }])
  expect(phase('boss')).toMatchObject([{ id: 'storm', options: { fadeSeconds: 2 } }])
  const saved = structuredClone(serialize(game))
  const released = phase('free')
  expect(released).toMatchObject([{ id: 'river', options: { fadeSeconds: 4 } }])
  expect(restoreState(saved, game).ok).toBe(true)
  expect(phase('free')).toEqual(released)
  game.destroy()
})

async function hashWithFade(fadeSeconds: number) {
  const { game, next } = await open({ director: story, music })
  playMusic(game, 'storm', { fadeSeconds })
  expect(next()).toMatchObject([{ id: 'storm', options: { fadeSeconds } }])
  const hash = hashState(game)
  game.destroy()
  return hash
}

test('call fades override the state without changing the simulation hash', async () => {
  expect(await hashWithFade(0)).toBe(await hashWithFade(7))
})

test('build reads a typed music call and skipping finishes the same request', async () => {
  const sequence: NonNullable<DirectorFiles['sequences']>[number] = {
    id: 'change',
    kind: 'sequence',
    format: 3,
    skippable: true,
    steps: [
      { id: 'wait', type: 'wait', ticks: 1 },
      { id: 'play', type: 'call', name: 'music', params: { state: 'river', resume: true, fadeSeconds: 0 } },
    ],
  }
  const files = [story, music, sequence]
  const read = async (path: string) =>
    new TextEncoder().encode(
      JSON.stringify(
        path === 'automata.json'
          ? {
              format: 1,
              id: 'game',
              name: 'Game',
              size: [320, 180],
              languages: ['en'],
              start: 'play',
              assets: [],
              content: files.map(({ id, kind }) => ({ id, kind, path: id + '.json' })),
            }
          : files.find((row) => row.id + '.json' === path),
      ),
    )
  const director = directorModule({ director: story, music, sequences: [sequence] })
  const { plan, content } = await createEngine().add(director).build({ read })
  for (const skip of [true, false]) {
    using game = createSimulation(plan, content, { players: 1, seed: 3 })
    director.sequences.start(game, 'change')
    if (skip) expect(director.sequences.skip(game, 'change')).toBe(true)
    else step(game, [])
    step(game, [])
    expect(takeSounds(game)).toMatchObject([{ id: 'river', options: { fadeSeconds: 0, resume: true } }])
  }
})
