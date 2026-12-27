import { expect, test } from 'bun:test'
import { createEngine, animation3D, writeContent } from '@automataframework/core'
import { animationProblems } from '../src/check-game/animation.ts'

function loaded(kind: string, value: unknown) {
  return { kind, path: kind + '.json', text: JSON.stringify(value), value }
}
const target = { subject: 'goal' }
const reach = { type: 'twoBoneIK', root: 'arm', middle: 'elbow', tip: 'hand', target }
const layer = { id: 'body', start: 'one', states: [{ id: 'one', clip: 'walk' }], transitions: [] }

test('overlapping writers are ordered notes and only deferred solvers report missing behavior', () => {
  const modifiers = [
    { id: 'first', ...reach },
    { id: 'last', ...reach },
    { id: 'watch', type: 'lookAt', joint: 'head', target },
    { id: 'point', type: 'aim', joint: 'head', target },
    { id: 'hold', type: 'fabrikIK', root: 'arm', tip: 'hand', target },
    { id: 'coil', type: 'splineIK', root: 'body', tip: 'head', path: 'path' },
    { id: 'swing', type: 'springBone', joints: ['tail'], stiffness: 1, damping: 1 },
    { id: 'copy', type: 'boneConstraint', joint: 'thumb', source: 'hand', copy: ['rotation'] },
    { id: 'map', type: 'retarget', from: 'keeper' },
    { id: 'fall', type: 'physicalBone', joints: ['hips'], blend: 1 },
  ]
  const file = animation3D.schema.parse({
    id: 'walk-cycle',
    kind: 'animation3D',
    format: 1,
    parameters: {},
    layers: [layer],
    modifiers,
  })
  expect(JSON.parse(writeContent(animation3D, file)).modifiers).toEqual(modifiers)
  const notes: string[] = []
  expect(animationProblems([loaded('animation3D', file)], undefined, (note) => notes.push(note))).toEqual([])
  expect(notes.filter((note) => note.includes('moves no joints'))).toHaveLength(2)
  expect(notes.join('\n')).toContain('map (retarget) moves no joints until M4A.1t')
  expect(notes.join('\n')).toContain('swing (springBone) Enable the cloth extension to move this modifier.')
  expect(notes.join('\n')).toContain('fall (physicalBone) moves no joints until M4B.7')
  expect(notes.join('\n')).toContain('elbow in order: first then last')
})

test('check distinguishes missing and nonnumeric fields and simultaneous versus exclusive clips', async () => {
  const { plan } = await createEngine().build()
  const position = { trait: 'position2D', field: 'x' }
  const files = [
    loaded('scene2D', { objects: [{ id: 'lamp', position2D: { x: 0 }, visible: true }] }),
    loaded('clip2D', {
      id: 'walk',
      propertyTracks: [{ target: position }, { target: { object: 'lamp', field: 'position2D.x' } }],
    }),
    loaded('clip2D', { id: 'run', propertyTracks: [{ target: position }] }),
  ]
  const run = { id: 'two', clip: 'run' }
  const check = (layers: unknown[]) =>
    animationProblems([...files, loaded('animation2D', { kind: 'animation2D', layers })], plan, () => {})
  expect(check([{ ...layer, states: [...layer.states, run] }])).toEqual([])
  expect(check([layer, { ...layer, id: 'legs', states: [run] }]).map((p) => p.message)).toEqual([
    'Clips "walk" and "run" can both write trait position2D.x on one tick.',
  ])
  const invalid = [
    { ...position, trait: 'missing' },
    { trait: 'subjectName', field: 'name' },
    { object: 'lost', field: 'x' },
    { object: 'lamp', field: 'visible' },
  ]
  files.push(loaded('clip3D', { id: 'bad', propertyTracks: invalid.map((field) => ({ target: field })) }))
  expect(check([]).map((p) => p.message)).toEqual([
    'Unknown property target "missing".',
    'Field "subjectName.name" is not a number.',
    'Unknown property target "lost".',
    'Field "lamp.visible" is not a number.',
  ])
})

function tracked(kind: string, id: string, field = 'x') {
  return loaded(kind, { id, propertyTracks: [{ target: { trait: 'position2D', field } }] })
}

test('a check without a game plan accepts a position2D track', () => {
  expect(animationProblems([tracked('clip2D', 'walk')], undefined, () => {})).toEqual([])
})

const legs = { ...layer, id: 'legs', states: [{ id: 'one', clip: 'run' }] }
test('a 3D clip cannot hide a 2D writer with the same id', async () => {
  const { plan } = await createEngine().build()
  const layers = [layer, legs]
  const files = [
    tracked('clip2D', 'walk'),
    tracked('clip2D', 'run'),
    tracked('clip3D', 'walk', 'y'),
    tracked('clip3D', 'run'),
    loaded('animation2D', { kind: 'animation2D', layers }),
    loaded('animation3D', { kind: 'animation3D', layers }),
  ]
  expect(animationProblems(files, plan, () => {}).map((problem) => problem.file)).toEqual(['animation2D.json'])
})

test('repeated states report each conflicting field once per animation file', async () => {
  const { plan } = await createEngine().build()
  const layers = [layer, { ...legs, states: [...legs.states, { id: 'two', clip: 'run' }] }]
  const file = loaded('animation2D', { kind: 'animation2D', layers })
  const files = [tracked('clip2D', 'walk'), tracked('clip2D', 'run'), file, { ...file, path: 'other.json' }]
  expect(animationProblems(files, plan, () => {}).map((problem) => problem.file)).toEqual([
    'animation2D.json',
    'other.json',
  ])
})

test('nested prefab fields use the full override path at each level', () => {
  const files = [
    loaded('scene3D', {
      objects: [
        {
          id: 'yard',
          prefab: 'house',
          overrides: { 'room/lamp': { position3D: { x: 4 } }, room: { position3D: { z: 1 } } },
        },
      ],
    }),
    loaded('prefab3D', {
      id: 'house',
      objects: [{ id: 'room', prefab: 'interior', overrides: { lamp: { position3D: { y: 2 } } } }],
    }),
    loaded('prefab3D', { id: 'interior', objects: [{ id: 'lamp' }] }),
    loaded('clip3D', {
      id: 'walk',
      propertyTracks: ['x', 'y', 'z'].map((key) => ({
        target: { object: 'yard/room/lamp', field: 'position3D.' + key },
      })),
    }),
  ]
  expect(animationProblems(files, undefined, () => {}).map((problem) => problem.message)).toEqual([
    'Field "yard/room/lamp.position3D.z" is not a number.',
  ])
})
