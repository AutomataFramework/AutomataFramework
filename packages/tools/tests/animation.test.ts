import { expect, test } from 'bun:test'
import { createEngine, animation3D, writeContent } from '@automataframework/core'
import { animationProblems } from '../src/check-game/animation.ts'

function loaded(kind: string, value: unknown) {
  return { kind, path: kind + '.json', text: JSON.stringify(value), value }
}
const target = { subject: 'goal' }
const reach = { type: 'twoBoneIK', root: 'arm', middle: 'elbow', tip: 'hand', target }
const layer = { id: 'body', start: 'one', states: [{ id: 'one', clip: 'walk' }], transitions: [] }

test('overlapping writers are ordered notes and each deferred solver names its milestone', () => {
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
  expect(notes.filter((note) => note.includes('M4A.1'))).toHaveLength(7)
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
