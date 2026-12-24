import { expect, test } from 'bun:test'
import { coreKinds, firstUid, newUid, upgradeFiles } from '../../../src/index.ts'

const row = (id: string, kind: string, folder = 'content') => ({ id, kind, path: `${folder}/${id}.json` })
const manifest = {
  format: 1,
  id: 'game',
  name: 'Game',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  kinds: [{ kind: 'level', path: 'content/kinds/level.json' }],
  content: [row('gates', 'rules'), row('one', 'level'), row('lost', 'level'), row('gates', 'rules', 'built')],
  assets: [{ id: 'coin', kind: 'image', path: 'images/coin.png' }],
}
const gates = {
  format: 1,
  id: 'gates',
  kind: 'rules',
  // oxlint-disable-next-line no-thenable -- a rule's action list
  rules: [{ id: 'open', trigger: 'use', when: [], then: [{ type: 'addItem', name: 'key' }] }],
}
const project = () => ({
  'automata.json': structuredClone(manifest),
  'content/gates.json': structuredClone(gates),
  'content/one.json': { format: 1, id: 'one', kind: 'level', stars: 3 },
  'built/gates.json': structuredClone(gates),
  'content/kinds/level.json': { type: 'object' },
})

test('an upgrade writes the newest formats, and one uid in each file and in its row', () => {
  const uid = firstUid('rules', 'gates')
  const one = firstUid('level', 'one')
  const changed = upgradeFiles(project(), coreKinds)
  expect(changed).toEqual({
    'automata.json': {
      ...manifest,
      format: 2,
      uid: firstUid('manifest', 'game'),
      kinds: { level: 'content/kinds/level.json' },
      content: [
        { ...manifest.content[0]!, uid },
        { ...manifest.content[1]!, uid: one },
        { ...manifest.content[2]!, uid: firstUid('level', 'lost') },
        { ...manifest.content[3]!, uid: newUid(new Set([uid]), 'rules', 'gates') },
      ],
      assets: [{ ...manifest.assets[0]!, uid: firstUid('image', 'coin') }],
    },
    'content/gates.json': {
      ...gates,
      format: 2,
      uid,
      rules: [
        {
          ...gates.rules[0]!,
          // oxlint-disable-next-line no-thenable -- a rule's action list
          then: [{ id: 'action-1', type: 'addItem', name: 'key' }],
        },
      ],
    },
    'content/one.json': { format: 1, id: 'one', uid: one, kind: 'level', stars: 3 },
  })
  expect(Object.keys(changed['content/one.json'] as object)).toEqual(['format', 'id', 'uid', 'kind', 'stars'])
})

test('two machines write equal bytes, and a second run changes nothing', () => {
  const files = project()
  const first = upgradeFiles(files, coreKinds)
  const shuffled = Object.fromEntries(Object.entries(project()).toReversed())
  expect(files).toEqual(project())
  for (const [path, file] of Object.entries(upgradeFiles(shuffled, coreKinds)))
    expect(JSON.stringify(file)).toBe(JSON.stringify(first[path]))
  expect(upgradeFiles({ ...files, ...first }, coreKinds)).toEqual({})
})

test('a uid that is there stays, in the file or in its row, and a new one never repeats it', () => {
  const taken = firstUid('level', 'one')
  const files = project()
  const kept = { ...files, 'content/gates.json': { ...gates, uid: taken } }
  const changed = upgradeFiles(kept, coreKinds)
  expect(changed['content/gates.json']).toMatchObject({ uid: taken })
  expect(changed['content/one.json']).toMatchObject({ uid: newUid(new Set([taken]), 'level', 'one') })
  const wrong = { ...files, 'content/one.json': { format: 1, id: 'one', uid: 7, kind: 'level' } }
  expect(upgradeFiles(wrong, coreKinds)['content/one.json']).toMatchObject({ uid: taken })
  const named = { ...manifest.content[1]!, uid: 'uid://0000000000001' }
  const listed = { ...files, 'automata.json': { ...manifest, content: [named] } }
  expect(upgradeFiles(listed, coreKinds)['content/one.json']).toMatchObject({ uid: 'uid://0000000000001' })
})

test('a file that no step can read stays as it is, and so does a project with no readable manifest', () => {
  const files = project()
  const newer = { ...files, 'content/gates.json': { ...gates, format: 9 } }
  expect(upgradeFiles(newer, coreKinds)['content/gates.json']).toBeUndefined()
  const other = { ...files, 'content/one.json': { format: 1, id: 'two', kind: 'level' } }
  expect(upgradeFiles(other, coreKinds)['content/one.json']).toBeUndefined()
  for (const broken of [undefined, null, [], { ...manifest, format: 9 }, { ...manifest, id: undefined }])
    expect(upgradeFiles({ ...files, 'automata.json': broken }, coreKinds)).toEqual({})
})
