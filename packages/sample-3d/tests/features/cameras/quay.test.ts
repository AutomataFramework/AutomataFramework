import { afterAll, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { newState, provide, release, step } from '@automataframework/core'
import { bodyPosition3D, placeBody3D, worldQuery3D } from '@automataframework/physics'
import { makeAssets } from '../../../make-assets.ts'
import { settings } from '../../../src/features/settings/settings.ts'
import { harbour } from '../../../src/features/world/harbour.ts'
import { loadYard } from '../../fixtures/figure.ts'

makeAssets()
const { own, game } = await loadYard(async (path) => readFileSync(join(import.meta.dirname, '../../../public', path)))
afterAll(() => release(own))
const start = { players: 1, seed: 17 }

test('the shoulder arm ignores quay props and trees but stops at hall walls', () =>
  provide(own, () => {
    newState(game, start)
    const query = worldQuery3D()
    const { armRadius, armMask } = settings().cameras.shoulder
    const scene = harbour().scene
    const posts = ['west', 'east'].flatMap((side) => [0, 1, 2].map((index) => side + '-post-' + index))
    for (const id of ['post-quay', 'cargo', ...posts, 'oak', 'pine']) {
      const { world } = scene.objects.find((object) => object.id === id)!
      const point = (offset: number) => ({ x: world[12]!, y: 0.9, z: world[14]! + offset })
      expect(query.sweep(point(-1), point(1), armRadius, { mask: armMask }), id).toBeNull()
      const hit = query.sweep(point(-1), point(1), armRadius)
      if (id === 'oak' || id === 'pine') expect(hit).toBeNull()
      else expect(hit?.body).toBe(id)
    }
    for (const x of [-5, 5]) {
      const hit = query.sweep({ x: 0, y: 1, z: -10 }, { x, y: 1, z: -10 }, armRadius, { mask: armMask })
      expect(hit?.body).toBe(x < 0 ? 'west' : 'east')
    }
  }))

test('walking down the quay keeps the shoulder arm fully extended', () =>
  provide(own, () => {
    let state = newState(game, start)
    const { far } = settings().cameras.shoulder.tiers
    for (let tick = 0; tick < 240 && bodyPosition3D('keeper').z > -4; tick++) {
      state = step(game, state, [{ down: [], sticks: { move: [0, -1] } }])
      expect(state.game.camera.tier).toBe('far')
      expect(state.game.camera.length).toBe(far)
    }
    expect(bodyPosition3D('keeper').z).toBeLessThanOrEqual(-4)
  }))

test('orbiting on the open quay keeps the far tier', () =>
  provide(own, () => {
    for (const x of [-3, 0, 3]) {
      let state = newState(game, start)
      placeBody3D('keeper', { x, y: 0.9, z: 1.5 })
      for (let yaw = 0; yaw < 360; yaw += 5) {
        state.game.camera.yaw = yaw
        state = step(game, state, [{ down: [], sticks: {} }])
        expect(state.game.camera.tier, JSON.stringify({ x, yaw })).toBe('far')
      }
    }
  }))
