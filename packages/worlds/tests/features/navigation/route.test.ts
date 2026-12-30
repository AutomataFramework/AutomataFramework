import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findPath3D, readNavigation3D } from '@automataframework/worlds'
import { goal, mesh, routes, travel } from './route.ts'

const start = { x: 0, y: 0, z: 0 }

test('M4B.7e all four crossings replay from a save halfway up the ladder', () => {
  const direct = travel({}, false)
  assert.deepEqual(direct, travel({}, true))
  assert.deepEqual(direct.events, [
    '0 link.started jump',
    '3 link.ended jump',
    '4 link.started climb',
    '9 link.ended climb',
    '10 link.started ladder',
    '17 link.ended ladder',
    '18 link.started portal',
    '19 link.ended portal',
  ])
  assert.deepEqual(direct.positions[11], { x: 8, y: 3, z: 0 })
  assert.deepEqual(direct.positions.at(-1), goal)
  assert.equal(direct.hashes[11], 'bb9e83449dcbca9d')
  assert.equal(direct.hashes.at(-1), 'fc1ae1e3162429e0')
})

test('refusing ladders takes the long way and replays the detour', () => {
  const detour = travel({ refuse: ['ladder'] }, false)
  assert.deepEqual(detour, travel({ refuse: ['ladder'] }, true))
  assert.ok(detour.positions.some((point) => point.z === 5))
  assert.ok(detour.positions.length > travel({}, false).positions.length)
  assert.deepEqual(detour.positions.at(-1), goal)
  assert.equal(detour.hashes[11], 'c00a587fd3fd7aff')
  assert.equal(detour.hashes.at(-1), 'b67f613cfa14a98e')
})

test('links are directed, filtered before search and snapped within half a metre', () => {
  assert.equal(findPath3D(routes, goal, start).status, 'partial')
  assert.equal(findPath3D(routes, start, goal, { allow: ['jump', 'climb', 'ladder'] }).status, 'partial')
  assert.deepEqual(findPath3D(routes, start, goal, { allow: ['jump'], refuse: ['jump'] }), {
    status: 'partial',
    steps: [{ kind: 'walk', to3D: { x: 1, y: 0, z: 0 } }],
  })
  assert.equal(findPath3D(routes, { ...start, y: 0.501 }, goal).status, 'failed')
  const attached = readNavigation3D(mesh, [
    { from3D: [0, 0.5, 0], to3D: [4, 0, 0], type: 'jump', cost: 1 },
    { from3D: [4, 0, 0], to3D: [8, 2.501, 0], type: 'climb', cost: 1 },
  ])
  assert.deepEqual(attached.unattached, [1])
  assert.deepEqual(findPath3D(attached, start, goal).steps[0], {
    kind: 'jump',
    from3D: start,
    to3D: { x: 4, y: 0, z: 0 },
    cost: 1,
  })
})
