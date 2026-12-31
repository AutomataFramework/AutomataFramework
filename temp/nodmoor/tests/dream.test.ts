// Plays the real rules with no screen, from the bed to the morning.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Game,
  type Inputs,
  type State,
  createSimulationHost,
  engineFor,
  gameFromPlan,
  loadGame,
  newState,
  simulationOf,
  step,
} from '@automataframework/core'
import { nodmoor } from '../src/game.ts'
import { apart, tileAt } from '../src/place.ts'
import { placeOf, places } from '../src/places/index.ts'
import type { Night, Play } from '../src/rules/state.ts'
import { canStand } from '../src/rules/walk.ts'
import { type Leg, route, story } from './route.ts'

const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path)).toString()
async function night() {
  const definition = nodmoor()
  const { plan } = await engineFor(definition).build({
    content: null,
    read: async (path) => new TextEncoder().encode(read(path)),
  })
  const host = createSimulationHost()
  host.plan = plan
  const loaded = await loadGame(async (path) => read(path), host, { kinds: Object.fromEntries(plan.kinds) })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems, null, 1))
  const game = gameFromPlan(definition, plan) as Game<Night>
  let state: State<Night> = newState(game, { players: 1, seed: 4 }, host)
  const now = () => (simulationOf(host) as Play).game
  const tick = (x = 0, y = 0, down: string[] = []) => {
    const inputs: Inputs = [{ down, sticks: { move: [x, y] } }]
    state = step(game, state, inputs)
  }
  const press = (action: string) => {
    tick(0, 0, [action])
    tick()
  }
  /** Walks to a spot the way the map allows, then does what the leg says. */
  const go = (leg: Leg) => {
    if (leg.wear) for (let round = 0; round < 7 && now().worn !== leg.wear; round += 1) press('change')
    expect(now().worn).toBe(leg.wear ?? now().worn)
    for (let ticks = 0; leg.to && ticks < 6000; ticks += 1) {
      const push = route(now(), leg.to)
      if (!push) break
      tick(...push)
      if (now().trip) return false
    }
    if (leg.act) press(leg.act)
    for (let wait = 0; wait < 90 && (now().trip || wait < 2); wait += 1) tick()
    return true
  }
  return { now, go, tick, press, outcome: () => state.outcome, ticks: () => state.tick }
}

test('five keepsakes come home before morning', async () => {
  const { now, go, outcome, ticks } = await night()
  for (const leg of story) {
    go(leg)
    if (leg.place) expect(places[now().place]!.id).toBe(leg.place)
    if (leg.has) expect(now().found).toContain(leg.has)
  }
  expect(outcome()).toBe('win')
  console.log('minutes', (ticks() / 3600).toFixed(1))
})

test('the door stays shut at night and the bowl wants something', async () => {
  const { now, go, outcome } = await night()
  go({ to: { x: 19.2, z: 17.9 }, act: 'act' })
  expect(outcome()).toBeFalsy()
  go({ to: { x: 18.5, z: 19.6 }, act: 'act' })
  expect(places[now().place]!.id).toBe('landing')
  go({ to: { x: 20, z: 21.2 }, act: 'act' })
  expect(now().given).toEqual([])
})

test('dark and staring send somebody back to the landing', async () => {
  const { now, tick } = await night()
  for (const [id, x, z] of [
    ['under', 18, 30.8],
    ['orchard', 22, 19.6],
  ] as const) {
    Object.assign(now(), { place: placeOf(id), x, z, trip: undefined })
    for (let wait = 0; wait < 400 && places[now().place]!.id === id; wait += 1) tick()
    expect(places[now().place]!.id).toBe('landing')
  }
})

test('every spot can be stood at and every arrival is free', () => {
  for (const place of places)
    for (const spot of place.spots) {
      const free = Array.from({ length: 24 }, (_, index) => {
        const turn = (index / 24) * Math.PI * 2
        return { x: spot.x + Math.cos(turn) * 0.7, z: spot.z + Math.sin(turn) * 0.7 }
      }).some(({ x, z }) => canStand(place, x, z, tileAt(place, x, z).high, true))
      expect([place.id, spot.does, free]).toEqual([place.id, spot.does, true])
      if (spot.does !== 'door') continue
      const there = places[placeOf(spot.to)]!
      expect([
        place.id,
        spot.to,
        canStand(there, spot.at.x, spot.at.z, tileAt(there, spot.at.x, spot.at.z).high, true),
      ]).toEqual([place.id, spot.to, true])
    }
  expect(apart({ x: 1, z: 1 }, { x: 39, z: 1 }, 40)).toBe(2)
})

test('up is always away from the camera, whichever way it looks', async () => {
  const { now, tick, press } = await night()
  for (const [turns, x, z] of [
    [0, 0, -1],
    [2, -1, 0],
    [4, 0, 1],
    [6, 1, 0],
  ] as const) {
    Object.assign(now(), { place: placeOf('landing'), x: 20, z: 23, trip: undefined })
    while (now().turn < turns) press('turn-right')
    for (let wait = 0; wait < 60; wait += 1) tick()
    const from = { x: now().x, z: now().z }
    for (let pace = 0; pace < 12; pace += 1) tick(0, -1)
    expect(Math.sign(Math.round((now().x - from.x) * 10))).toBe(x)
    expect(Math.sign(Math.round((now().z - from.z) * 10))).toBe(z)
  }
})
