import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findPath, readNavigation, walkerFor } from '@automataframework/worlds'
import { goal, mesh, routes, travel } from './route.ts'

const origin = { x: 0, y: 0, z: 0 }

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
  assert.equal(findPath(routes, goal, origin).status, 'partial')
  assert.equal(findPath(routes, origin, goal, { allow: ['jump', 'climb', 'ladder'] }).status, 'partial')
  assert.deepEqual(findPath(routes, origin, goal, { allow: ['jump'], refuse: ['jump'] }), {
    status: 'partial',
    steps: [{ kind: 'walk', to3D: { x: 1, y: 0, z: 0 } }],
  })
  assert.equal(findPath(routes, { ...origin, y: 0.501 }, goal).status, 'failed')
  const attached = readNavigation(mesh, [
    { from3D: [0, 0.5, 0], to3D: [4, 0, 0], type: 'jump', cost: 1 },
    { from3D: [4, 0, 0], to3D: [8, 2.501, 0], type: 'climb', cost: 1 },
  ])
  assert.deepEqual(attached.unattached, [1])
  assert.deepEqual(findPath(attached, origin, goal).steps[0], {
    kind: 'jump',
    from3D: origin,
    to3D: { x: 4, y: 0, z: 0 },
    cost: 1,
  })
})

test('a walker can close and reopen one of two doors on the same mesh', () => {
  const doors = readNavigation(mesh, [
    { from3D: [0, 0, 0], to3D: [40, 0, 0], type: 'portal', cost: 1 },
    { from3D: [0, 0, 0], to3D: [4, 0, 0], type: 'portal', cost: 1 },
    { from3D: [4, 0, 0], to3D: [8, 2, 0], type: 'portal', cost: 1 },
  ])
  const destination = { x: 8, y: 2, z: 0 }
  const actor = { position3D: origin, facing3D: { x: 1, y: 0, z: 0 } }
  const walker = walkerFor(actor, doors, { version: 0, closed: {} }, 30)
  const shut = { closedLinks: [2] }
  assert.equal(walker.moveTo(destination), 'complete')
  assert.equal(walker.moveTo(destination, shut), 'partial')
  const route = findPath(doors, origin, destination, shut)
  assert.deepEqual(
    route.steps.filter((step) => step.kind === 'portal').map((step) => step.to3D),
    [{ x: 4, y: 0, z: 0 }],
  )
  assert.equal(walker.moveTo(destination, { closedLinks: [] }), 'complete')
})

test('starting on the shared vertex of two portals walks two metres directly to the destination', () => {
  const vertices = [0, 0, 0, 0, 0, 2, 2, 0, 2, 2, 0, 0, 0, 0, 4, 2, 0, 4, 4, 0, 4, 4, 0, 2]
  const polys = [{ vertices: [0, 1, 2, 3] }, { vertices: [1, 4, 5, 2] }, { vertices: [2, 5, 6, 7] }]
  const floor = readNavigation({ format: 1, mesh: { tiles: { 0: { vertices, polys } } } }, [])
  const start = { x: 2, y: 0, z: 2 }
  const destination = { x: 4, y: 0, z: 2 }
  assert.deepEqual(findPath(floor, start, destination), {
    status: 'complete',
    steps: [{ kind: 'walk', to3D: destination }],
  })
})

test('a walk from above the mesh lands before crossing a link or following a partial route', () => {
  const above = { ...origin, y: 0.25 }
  const landing = { kind: 'walk', to3D: origin }
  assert.deepEqual(findPath(routes, above, goal).steps, [landing, ...findPath(routes, origin, goal).steps])
  assert.deepEqual(findPath(routes, above, goal, { allow: [] }).steps, [
    landing,
    { kind: 'walk', to3D: { x: 1, y: 0, z: 0 } },
  ])
})

function tile(x: number) {
  return { vertices: [x, 0, 0, x, 0, 1, x + 1, 0, 0], polys: [{ vertices: [0, 1, 2] }] }
}

test('tile keys order polygons numerically for integers and lexically for names', () => {
  const tiles = { west: tile(12), east: tile(11), 10: tile(10), 2: tile(2), '-1': tile(-1) }
  const floor = readNavigation({ format: 1, mesh: { tiles } }, [])
  assert.deepEqual(
    floor.polygons.map((polygon) => polygon[0]!.x),
    [-1, 2, 10, 11, 12],
  )
})
