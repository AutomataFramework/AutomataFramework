import { expect, test } from 'bun:test'
import { canonicalFiles, coreKinds, firstUid } from '../../../src/index.ts'

const row = (id: string, kind: string, folder = 'content') => ({ id, kind, path: `${folder}/${id}.json` })
const files = {
  'automata.json': {
    assets: [],
    content: [row('gates', 'rules'), row('one', 'level'), row('gates', 'rules', 'built')],
    extensions: [],
    format: 1,
    id: 'game',
    kinds: [{ kind: 'level', path: 'content/kinds/level.json' }],
    languages: ['en'],
    name: 'Game',
    orientations: 'both',
    size: [320, 180],
    start: 'play',
  },
  'content/gates.json': { kind: 'rules', id: 'gates', format: 2, rules: [] },
  'content/one.json': { stars: 3, lives: 5, id: 'one', kind: 'level', format: 1 },
  'built/gates.json': { kind: 'rules', id: 'gates', format: 2, rules: [] },
  'content/kinds/level.json': {
    type: 'object',
    additionalProperties: false,
    properties: { lives: { type: 'integer', default: 5 }, stars: { type: 'integer' } },
  },
}
const texts = (changes: object = {}): Record<string, string> =>
  Object.fromEntries(Object.entries({ ...files, ...changes }).map(([path, file]) => [path, JSON.stringify(file)]))

test('a game gets the newest formats, a uid for each file and one form, and a second run changes nothing', () => {
  const given = texts()
  const saved = canonicalFiles(given, coreKinds)
  expect(Object.keys(saved).toSorted()).toEqual(['automata.json', 'content/gates.json', 'content/one.json'])
  expect(saved['content/one.json']).toBe(`{
  "format": 1,
  "id": "one",
  "uid": "${firstUid('level', 'one')}",
  "kind": "level",
  "stars": 3
}
`)
  const manifest = JSON.parse(saved['automata.json']!)
  expect(Object.keys(manifest).slice(0, 6)).toEqual(['format', 'id', 'uid', 'name', 'size', 'orientations'])
  expect(manifest).toMatchObject({ format: 2, kinds: { level: 'content/kinds/level.json' } })
  expect(manifest.extensions).toBeUndefined()
  expect(canonicalFiles({ ...given, ...saved }, coreKinds)).toEqual({})
})

test('a file with a mistake stays as it is, while the others are saved', () => {
  const wrong = { 'content/gates.json': { ...files['content/gates.json'], rules: 'none' } }
  expect(Object.keys(canonicalFiles(texts(wrong), coreKinds))).toEqual(['automata.json', 'content/one.json'])
  const own = { 'content/one.json': { ...files['content/one.json'], stars: 'three' } }
  expect(Object.keys(canonicalFiles(texts(own), coreKinds))).toEqual(['automata.json', 'content/gates.json'])
  const shape = { 'content/kinds/level.json': { type: 'cloud' } }
  expect(Object.keys(canonicalFiles(texts(shape), coreKinds))).toEqual(['automata.json', 'content/gates.json'])
  const unread = { ...texts(), 'content/gates.json': '{ "format": 2,' }
  expect(Object.keys(canonicalFiles(unread, coreKinds))).toEqual(['automata.json', 'content/one.json'])
  expect(canonicalFiles({ ...texts(), 'automata.json': '[' }, coreKinds)).toEqual({})
})

test('a file of a kind that is not known stays as it is until its package is there', () => {
  const { rules: _rules, ...others } = coreKinds
  expect(Object.keys(canonicalFiles(texts(), others))).toEqual(['automata.json', 'content/one.json'])
})

test('a manifest that sets up its look is saved too', () => {
  const look = { preset: 'vintage', bloom: false }
  const saved = canonicalFiles(texts({ 'automata.json': { ...files['automata.json'], look3D: look } }), coreKinds)
  expect(JSON.parse(saved['automata.json']!).look3D).toEqual(look)
})
