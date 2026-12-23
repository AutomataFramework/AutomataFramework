import { expect, test } from 'bun:test'
import { newState, step, serialize, restoreState } from '@automataframework/core'
import { bodyPosition3D, worldQuery3D } from '@automataframework/physics'
import { worldQuestions3D } from '../../../src/index.ts'
import { setPortal3D } from '../../../src/play.ts'
import { inHarbour, paths, quay, yard, start, type HarbourState } from '../../fixtures/harbour/game.ts'

test('PHY-74 the gate stops physics, sight and routing together across a save', () =>
  inHarbour((game, own) => {
    let state = newState(game, start, own)
    const from = { x: 7.4, y: 0.6, z: -1 },
      to = { ...from, z: 1 }
    function check(closed: boolean) {
      const { blockers } = state.game
      const ask = worldQuestions3D(worldQuery3D(own), paths, blockers)
      expect(blockers.closed.gate).toBe(closed)
      expect(ask.sight(from, to)?.body === 'gate').toBe(closed)
      expect(ask.route(quay, yard) === null).toBe(closed)
      expect(ask.sweep(from, to, 0.15)?.body === 'gate').toBe(closed)
    }
    setPortal3D(own, state.game.blockers, 'gate', false)
    setPortal3D(own, state.game.blockers, 'gate', true)
    expect(state.game.blockers.version).toBe(2)
    check(true)
    const saved = JSON.stringify(serialize(state))
    function roll(closed: boolean) {
      state = step(game, state, [{ down: [], sticks: {} }])
      const first = bodyPosition3D(own, 'ball').z
      if (closed) expect(first).toBeLessThan(-0.29)
      else expect(first).toBeGreaterThan(-0.27)
      for (let tick = 1; tick < 14; tick++) state = step(game, state, [{ down: [], sticks: {} }])
      return bodyPosition3D(own, 'ball').z
    }
    expect(roll(true)).toBeLessThan(-0.25)
    setPortal3D(own, state.game.blockers, 'gate', false)
    const loaded = restoreState<HarbourState>(JSON.parse(saved), own)
    if (!loaded.ok) throw new Error(loaded.missing)
    state = loaded.state
    check(true)
    setPortal3D(own, state.game.blockers, 'gate', false)
    check(false)
    expect(roll(false)).toBeGreaterThan(0.3)
  }))
