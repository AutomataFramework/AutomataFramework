import { afterEach, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { distance3D } from '@automataframework/core'
import { findPath } from '@automataframework/worlds'
import { plan } from '../art/plan.ts'
import { reach, rounds, walkTowards } from '../src/listeners.ts'
import { carries } from '../src/noise.ts'
import { footfall } from '../src/player.ts'
import { at, flatDistance, gate3D, listenerPlaces, songPlaces, start3D } from '../src/things.ts'
import { type Table, enter, goHome, press, routes, towards } from './play.ts'

afterEach(goHome)
const still = press(0)
const statue = ({ simulation }: Table) => simulation.game.listeners[0]!
/** Puts the first statue somewhere, standing still with nothing on its mind. */
function stand(table: Table, x: number, z: number) {
  Object.assign(statue(table), {
    position3D: at(x, 0.05, z),
    feet3D: at(x, 0, z),
    mood: 'patrol',
    still: 9999,
  })
  delete statue(table).navigation
}

describe('the yard', () => {
  test('is the plan that art/plan.ts draws', () => {
    const { uid: _uid, ...file } = JSON.parse(
      readFileSync(join(import.meta.dirname, '../public/content/yard.json'), 'utf8'),
    )
    expect(file).toEqual(JSON.parse(JSON.stringify(plan)))
  })

  test('joins every place that anything walks to', () => {
    const places = [
      ...songPlaces.map(({ position3D }) => position3D),
      ...listenerPlaces.map(({ position3D }) => position3D),
      ...Object.values(rounds).flat(),
      at(gate3D.x + 2, 0, 0),
    ]
    for (const place of places) expect([place, findPath(routes, start3D, place).status]).toEqual([place, 'complete'])
  })

  test('stands the player on the floor, facing the fountain', async () => {
    const table = await enter()
    table.run(30, still)
    const { feet3D, player, camera } = table.simulation.game
    expect(distance3D(feet3D, start3D)).toBeLessThan(0.02)
    expect(player.ground).toBe('cobble')
    expect(player.facing3D.x).toBeLessThan(-0.99)
    expect(camera.yaw).toBe(-90)
  })

  test('keeps the camera out of the walls and off the player', async () => {
    const table = await enter()
    table.run(600, (simulation) => {
      const { camera, feet3D } = simulation.game
      if (simulation.state.tick > 30) expect(camera.arm.value).toBeGreaterThan(0.8)
      expect(Math.abs(feet3D.z)).toBeLessThan(9)
      return press(...towards(simulation, songPlaces[0].position3D))
    })
  })

  test('makes the player walk round the fountain', async () => {
    const table = await enter()
    table.run(240, (simulation) => {
      expect(simulation.game.feet3D.y).toBeLessThan(0.05)
      return press(...towards(simulation, at(-5, 0, 0)))
    })
    expect(table.simulation.game.feet3D.x).toBeGreaterThan(1.6)
  })

  test('shuts the gate until all five lights are carried', async () => {
    const table = await enter()
    stand(table, -8, -5)
    table.run(120, press(...towards(table.simulation, gate3D)))
    expect(table.simulation.game.feet3D.x).toBeLessThan(gate3D.x)
    expect(table.state.outcome).toBeNull()
  })
})

describe('sound', () => {
  test('a run carries far, a hush does not, and boards creak', () => {
    expect(footfall(4.3, 'cobble', 0)).toBeGreaterThan(8)
    expect(footfall(1.8, 'cobble', 0)).toBeLessThan(2.5)
    expect(footfall(4.3, 'wood', 0)).toBeGreaterThan(footfall(4.3, 'cobble', 0) * 1.4)
    expect(footfall(4.3, 'cobble', 5)).toBeGreaterThan(footfall(4.3, 'cobble', 0))
  })

  test('the fountain hides half of it', () => {
    expect(carries(at(2, 0, 1), 8)).toBe(4)
    expect(carries(at(6, 0, 1), 8)).toBe(8)
  })

  test('a statue five metres away hears a run and misses a hush', async () => {
    const quiet = await enter()
    stand(quiet, 6.2, -5)
    quiet.run(60, press(0, -1, ['hush']))
    expect(statue(quiet).mood).toBe('patrol')
    const loud = await enter()
    stand(loud, 6.2, -5)
    loud.run(60, press(0, -1))
    expect(['search', 'chase']).toContain(statue(loud).mood)
  })

  test('standing still beside a statue is safe until it walks into you', async () => {
    const table = await enter()
    stand(table, 6.2, -1.5)
    table.run(240, still)
    expect(table.state.outcome).toBeNull()
    stand(table, 6.2, -reach / 2)
    table.run(120, still)
    expect(table.state.outcome).toBe('lose')
  })
})

describe('pebbles', () => {
  test('land where the ring shows and call the statue there', async () => {
    const table = await enter()
    stand(table, 0, -3.8)
    table.run(20, press(0, 0, ['toss']))
    const landing = { ...table.simulation.game.landing3D! }
    let knock = null as { x: number; y: number; z: number } | null
    table.run(90, (simulation) => {
      knock ??= simulation.game.noises.find(({ kind }) => kind === 'pebble')?.position3D ?? null
      return still
    })
    expect(table.simulation.game.pebbles).toBe(2)
    expect(knock).not.toBeNull()
    expect(flatDistance(knock!, landing)).toBeLessThan(0.4)
    expect(statue(table).mood).toBe('search')
  })

  test('a sound from a flower bed sends the statue to the floor beside it', async () => {
    const table = await enter()
    const bed = at(5, 0.75, 3)
    expect(findPath(routes, start3D, bed).status).toBe('failed')
    expect(walkTowards(statue(table), routes, bed)).toBe(true)
  })
})
