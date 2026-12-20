import { expect, test } from 'bun:test'
import {
  type PathsFile,
  createBlockers,
  createPathMap,
  createWalk,
  requestRoute,
  setBlocker,
} from '@automataframework/extensions/paths'
import { createPathMap3D, nextPlace3D } from '../../../src/index.ts'

const positions3D = [0, 4, 8, 12].map((z) => ({ x: 1, y: 5, z }))
const paths: PathsFile = {
  format: 1,
  kind: 'paths',
  id: 'town',
  blockers: ['bridge', 'gate'].map((id) => ({ id, closed: false })),
  graph: {
    places: ['start', 'east', 'west', 'end'].map((id, x) => ({ id, position2D: { x, y: 0 } })),
    edges: [
      { from: 'start', to: 'west', cost: 2, blocker: 'gate' },
      { from: 'start', to: 'east', cost: 2, blocker: 'bridge' },
      { from: 'east', to: 'end', cost: 3 },
      { from: 'west', to: 'end', cost: 3 },
    ],
  },
}
const map = createPathMap3D(paths, positions3D)

test('PHY-60 equal costs, closures and unreachable goals match the path map', () => {
  const original = createPathMap(paths)
  const blockers = createBlockers(paths)
  for (const id of ['', 'bridge', 'gate']) {
    if (id) setBlocker(blockers, id, true)
    expect(map.route(blockers, 0, 3)).toEqual(original.route(blockers, 0, 3))
  }
  expect(() => createPathMap3D(paths, [])).toThrow('position')
})

test('PHY-61 a walker advances at flat reach without moving the body', () => {
  const blockers = createBlockers(paths)
  const walk = createWalk()
  const next = (z: number) => nextPlace3D(map, blockers, walk, Object.freeze({ x: 1, y: -8, z }), 1)
  expect(next(0).status).toBe('idle')
  requestRoute(map, blockers, walk, 0, 3)
  expect(next(2)).toEqual({ status: 'walking', place: 1, position3D: positions3D[1]! })
  expect(next(3)).toMatchObject({ status: 'walking', place: 3 })
  expect(next(11).status).toBe('arrived')
  expect(next(12).status).toBe('idle')
})

test('PHY-61 reroute between places, wait when blocked and resume from the last place', () => {
  const blockers = createBlockers(paths)
  const walk = createWalk()
  requestRoute(map, blockers, walk, 0, 3)
  const next = () => nextPlace3D(map, blockers, walk, { x: 1, y: 5, z: 2 }, 1)
  expect(next()).toMatchObject({ place: 1 })
  setBlocker(blockers, 'bridge', true)
  expect(next()).toMatchObject({ place: 2 })
  setBlocker(blockers, 'gate', true)
  expect(next().status).toBe('blocked')
  setBlocker(blockers, 'bridge', false)
  expect(next()).toMatchObject({ place: 1 })
})
