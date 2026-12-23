import { hostOf, createEngine } from '../../../src/index.ts'
import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createWorld, trait as rawTrait } from 'koota'
import {
  type Game,
  createSimulationHost,
  createSaves,
  entityCounts,
  hashState,
  isDown,
  newState,
  position2D as corePosition,
  random,
  recordPlay,
  restore,
  replayPlay,
  serialize,
  snapshot,
  step,
  trait,
} from '../../../src/index.ts'
import { forAll } from '../../lib/property.ts'
import { type G, hitPoints, jump, none, position2D, right, worldGame } from './world-game.ts'

const memory = () => {
  const data = new Map<string, string>()
  return {
    get: (k: string) => data.get(k) ?? null,
    set: (k: string, v: string) => void data.set(k, v),
    remove: (k: string) => void data.delete(k),
  }
}

function recorded(seed: number, length: number, pick: (n: number) => typeof none) {
  using own = createSimulationHost()
  const rec = recordPlay(worldGame, { players: 1, seed }, undefined, own)
  for (let n = 0; n < length; n += 1) rec.push(pick(n))
  return rec.finish()
}

test('property: a game with 200 entities, added and removed as it plays, replays to the same hash ten times', () => {
  forAll((dice) => {
    const play = recorded(dice.int(1_000_000), 20 + dice.int(60), () => dice.pick([none, right, jump]))
    for (let n = 0; n < 10; n += 1) {
      using own = createSimulationHost()
      const replayed = replayPlay(worldGame, JSON.parse(JSON.stringify(play)), own)
      expect(replayed.same).toBe(true)
      expect(replayed.hash).toBe(play.end.hash)
    }
  }, 40)
}, 30_000)

test('the world is in the hash: one entity more or less changes it, and its JSON never holds raw Koota ids', () => {
  const state = newState(worldGame, { players: 1, seed: 1 })
  const before = hashState(state)
  const made = state.world.spawn(position2D({ x: 1, y: 1 }))
  expect(hashState(state)).not.toBe(before)
  made.destroy()
  expect(hashState(state)).toBe(before)
  state.world.query(position2D)[0]?.destroy()
  expect(hashState(state)).not.toBe(before)
  expect(JSON.stringify(state)).not.toContain('entities')
  expect(serialize(state).entities).toHaveLength(199)
})

test('a save of a world game reads back, through restore, to the same hash and the same snapshot bytes', () => {
  const play = recorded(9, 50, (n) => [none, right, jump][n % 3] ?? none)
  const { state } = replayPlay(worldGame, play)
  const bytes = JSON.stringify(snapshot(state.world))
  const saves = createSaves(memory(), 'world', () => 1)
  expect(saves.write('1', state).ok).toBe(true)
  newState(worldGame, { players: 1, seed: 2 })
  const back = saves.read('1', hostOf(state))
  if (!back.ok) throw new Error('the save did not read')
  expect(hashState(back.value)).toBe(play.end.hash)
  expect(JSON.stringify(snapshot(back.value.world))).toBe(bytes)
})

test('a save naming a trait the game no longer has is a plain problem', () => {
  const saves = createSaves(memory(), 'world', () => 1)
  const state = newState(worldGame, { players: 1, seed: 2 })
  const text = JSON.stringify({
    format: 1,
    id: 'world-1',
    game: 'world',
    savedAt: 1,
    tick: 0,
    state: { ...serialize(state), entities: [{ wings: true }] },
  })
  expect(saves.importInto('1', text).ok).toBe(true)
  const back = saves.read('1')
  expect(back.ok).toBe(false)
  if (!back.ok) expect(back.problems[0]?.message).toContain('"wings"')
})

test('the same play in a world in another slot gives the same hash', () => {
  const play = recorded(77, 60, (n) => [jump, right, none][n % 3] ?? none)
  const taken = [createWorld(), createWorld(), createWorld()]
  const own = createSimulationHost()
  try {
    const replayed = replayPlay(worldGame, play, own)
    expect(replayed.same).toBe(true)
    expect(own.world.id).not.toBe(0)
  } finally {
    own.destroy()
    for (const world of taken) world.destroy()
  }
})

test('1,000 newState and replay cycles run without a throw', () => {
  const play = recorded(5, 5, () => jump)
  for (let n = 0; n < 1000; n += 1) {
    using own = createSimulationHost()
    newState(worldGame, { players: 1, seed: n }, own)
    expect(replayPlay(worldGame, play, own).same).toBe(true)
  }
}, 60_000)

test('1,000 contexts made and released do not run out of Koota worlds', () => {
  for (let n = 0; n < 1000; n += 1) {
    const own = createSimulationHost()
    newState(worldGame, { players: 1, seed: n }, own)
    own.destroy()
  }
})

test('a play and a save recorded on main before worlds existed load and give the same hash', () => {
  const fixture = JSON.parse(readFileSync(`${import.meta.dir}/fixtures/main-ea60b9d.json`, 'utf8'))
  const game: Game<{ x: number; dice: number[] }> = {
    init: () => ({ x: 0, dice: [] }),
    update(state, _inputs, simulation) {
      if (isDown(simulation, 'right')) state.game.x += 1
      if (isDown(simulation, 'jump')) state.game.dice.push(Math.floor(random(simulation) * 100))
      return state
    },
  }
  expect(replayPlay(game, fixture.play).same).toBe(true)
  const store = memory()
  const saves = createSaves(store, 'fixture', () => 1)
  expect(saves.importInto('1', fixture.save).ok).toBe(true)
  const back = saves.read('1')
  if (!back.ok) throw new Error('the old save did not read')
  expect(hashState(back.value)).toBe(fixture.saveHash)
})

test('step puts the world back on a state the game copied with a spread', () => {
  const copying: Game<G> = {
    ...worldGame,
    update: (state, _inputs, simulation) => ({ ...worldGame.update(state, none, simulation) }),
  }
  const state = newState(copying, { players: 1, seed: 3 })
  const next = step(copying, state, none)
  expect(next).not.toBe(state)
  expect(next.world).toBe(state.world)
  expect(hashState(next)).not.toBe(hashState({ ...next } as never))
})

test('a trait made outside core, without a name, is refused by the snapshot in plain words', () => {
  const state = newState(worldGame, { players: 1, seed: 3 })
  state.world.spawn(rawTrait({ secret: 1 })({ secret: 2 }))
  expect(() => hashState(state)).toThrow(/without a name/)
})

test('duplicate names are refused within a plan and independent definitions have distinct identities', async () => {
  expect(trait('position2D', { x: 0, y: 0 })).not.toBe(position2D)
  await expect(
    createEngine()
      .traits(hitPoints, trait('hitPoints', { hp: 1, mp: 2 }))
      .build(),
  ).rejects.toThrow(/Duplicate trait.*hitPoints/)
})

const runOrder = (order: string): string =>
  execFileSync(
    'bun',
    [
      '-e',
      `
      const core = await import(${JSON.stringify(`${import.meta.dir}/../../../src/index.ts`)})
      const made = {}
      for (const name of ${order}) made[name] = core.trait(name, { v: 0 })
      const state = core.newState({traits:Object.values(made), init: (_s, w) => { for (let n = 0; n < 5; n += 1) w.spawn(made.a({ v: n }), made.b({ v: n * 2 }), made.c({ v: 9 })); return {} }, update: (s) => s }, { players: 1, seed: 1 })
      console.log(JSON.stringify(core.snapshot(state.world)) + ' ' + core.hashState(state))
    `,
    ],
    { encoding: 'utf8' },
  ).trim()

test('the trait definition order does not change the snapshot', () => {
  expect(runOrder(`['a', 'b', 'c']`)).toBe(runOrder(`['c', 'a', 'b']`))
})

test("core's position2D trait is the one a game gets by asking for it by name", () => {
  expect(corePosition).toBe(position2D)
})

test('entityCounts gives the entity count and the count per named trait, for ?debug', () => {
  const state = newState(worldGame, { players: 1, seed: 1 })
  const counts = entityCounts(state.world)
  expect(counts.entities).toBe(200)
  expect(Object.fromEntries(counts.traits)).toEqual({ enemy: 67, follows: 39, hitPoints: 200, position2D: 200 })
})

test('a save from before 2D names said 2D still loads: its "position" comes back as position2D', () => {
  const world = createWorld()
  expect(
    restore(
      world,
      [{ position: { x: 3, y: 4 }, hitPoints: { hp: 9 } }],
      new Map(worldGame.traits!.map((t) => [t.traitName, t])),
    ),
  ).toEqual({ ok: true })
  expect(snapshot(world)).toEqual([{ hitPoints: { hp: 9 }, position2D: { x: 3, y: 4 } }])
  world.destroy()
})

test("a game's own trait that still has an old name keeps it, and a name nobody has is still refused", () => {
  const label = trait('label', { words: '' })
  const world = createWorld()
  expect(restore(world, [{ label: { words: 'hi' } }], new Map([['label', label]]))).toEqual({ ok: true })
  expect(world.entities.some((entity) => entity.get(label)?.words === 'hi')).toBe(true)
  world.destroy()
  // Other suites may have registered shape2D. Exercise the missing alias in a core-only process.
  const output = execFileSync(
    'bun',
    [
      '-e',
      `
    const core=await import(${JSON.stringify(import.meta.dir + '/../../../src/index.ts')})
    console.log(JSON.stringify(core.restore(core.createSimulationHost().world,[{shape:{kind:'rect'}}])))
  `,
    ],
    { encoding: 'utf8' },
  )
  expect(JSON.parse(output)).toEqual({ ok: false, missing: 'shape' })
})
