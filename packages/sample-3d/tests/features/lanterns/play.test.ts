import { expect, test } from 'bun:test'
import {
  hashState,
  newState,
  step,
  takeCheckpoint,
  takeSounds,
  serialize,
  restoreState,
  type Play,
  type Inputs,
} from '@automataframework/core'
import { bodyPosition3D, placeBody3D, worldQuery3D } from '@automataframework/physics'
import { createPathMap3D } from '@automataframework/worlds'
import { harbour } from '../../../src/features/world/harbour.ts'
import { holdTicks, posts } from '../../../src/features/lanterns/light.ts'
import recording from '../../replays/through.json' with { type: 'json' }
import { yard, start } from './run.ts'

const act: Inputs = [{ down: ['act'], sticks: {} }]
const idle: Inputs = [{ down: [], sticks: {} }]
const ahead: Inputs = [{ down: [], sticks: { move: [0, -1] } }]
test('G3D-15 and G3D-16 only uninterrupted holds in reach light the posts and unlock both routes', () =>
  yard((game) => {
    let state = newState(game, start)
    const world = harbour()
    const map = createPathMap3D(world.paths, world.positions3D)
    const route = () => map.route(state.game.blockers, map.places.get('yard')!, map.places.get('stairs')!)
    const passage = () =>
      worldQuery3D().sweep({ x: 0, y: 2, z: -24 }, { x: 0, y: 2, z: -26 }, 0.3, { skip: [state.game.capsule.id] })
    function advance(inputs: Inputs, ticks: number) {
      for (let tick = 0; tick < ticks; tick++) step(game, state, inputs)
    }
    advance(act, holdTicks + 1)
    expect(state.game.count).toBe('0 / 3')
    advance(ahead, 380)
    expect(bodyPosition3D('keeper').z).toBeCloseTo(-24.5, 0)
    state = newState(game, start)
    for (const [index, { id, position3D }] of posts(world).entries()) {
      placeBody3D('keeper', { x: 0, y: 1.1, z: position3D.z })
      advance(idle, 12)
      advance(act, holdTicks - 1)
      advance(idle, 1)
      expect(state.game.held).toBe(0)
      advance(act, holdTicks - 1)
      expect(state.game.count).toBe(index + ' / 3')
      expect(route()).toBeNull()
      expect(passage()?.body).toBe('gate')
      takeSounds()
      advance(act, 1)
      expect(takeSounds()).toContainEqual({ id, options: { position3D } })
      expect(state.game.count).toBe(index + 1 + ' / 3')
    }
    expect(route()).not.toBeNull()
    expect(passage()).toBeNull()
    placeBody3D('keeper', { x: -3.8, y: 1.1, z: -24.4 })
    advance(ahead, 15)
    expect(bodyPosition3D('keeper').z).toBeLessThan(-25)
  }))

test('G3D-19 one checkpoint save and a 0.6 second fall', () =>
  yard((game) => {
    const state = newState(game, start)
    let saves = 0
    for (let tick = 0; tick < 50; tick++) {
      step(game, state, ahead)
      if (takeCheckpoint()) saves++
    }
    expect(saves).toBe(1)
    expect(state.game.play.checkpoint).toBe('landing')
    for (let tick = 0; tick < 180 && state.game.play.fallAt === null; tick++)
      step(game, state, [{ down: [], sticks: { move: [-1, 0] } }])
    const fall = state.game.play.fallAt
    expect(fall).not.toBeNull()
    for (let tick = 1; tick < 35; tick++) step(game, state, idle)
    expect(bodyPosition3D('keeper').y).toBeLessThan(-1)
    step(game, state, idle)
    expect(state.game.play.appearedAt).toBe(fall! + 35)
    expect(bodyPosition3D('keeper').z).toBeCloseTo(1)
    expect(state.game.life.health.now).toBe(1)
  }))

test('G3D-19 and G3D-20 recorded ascent wins twice and resumes from five saves', () =>
  yard((game) => {
    const play = recording as Play
    const inputs = play.runs.flatMap(([ticks, input]) => Array<Inputs>(ticks).fill(input))
    function run(saveAt?: number) {
      let state = newState(game, { seed: play.seed, players: play.players })
      const hashes = []
      let arrived = false
      for (const input of inputs) {
        state = step(game, state, input)
        if (state.game.levels.now === 'roof' && !arrived) {
          expect(bodyPosition3D('keeper').z).toBeCloseTo(-46)
          arrived = true
        }
        if (state.tick === saveAt) {
          const saved = serialize(state)
          const result = restoreState(JSON.parse(JSON.stringify(saved)) as typeof saved)
          if (!result.ok) throw new Error(result.missing)
          state = result.state
        }
        if (!saveAt) hashes.push(hashState(state))
      }
      expect(arrived).toBe(true)
      expect(state.outcome).toBe('win')
      expect({ tick: state.tick, hash: hashState(state) }).toEqual(play.end)
      return hashes
    }
    expect(run()).toEqual(run())
    for (const tick of [32, 154, 291, 385, 430]) run(tick)
  }))
