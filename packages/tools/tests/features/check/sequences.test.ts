import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

const wait = { type: 'wait', ticks: 1 }
const move = { type: 'move', who: 'ferryman', to: 'bote' }
const say = { type: 'say', talk: 'ferry', card: 'thanks' }
const give = { type: 'give', item: 'tikcet' }
const paths = {
  kind: 'paths',
  id: 'dock-paths',
  graph: { places: [{ id: 'boat', position2D: { x: 0, y: 0 } }], edges: [] },
}
const dialogue = { kind: 'dialogue', id: 'ferry', cards: [{ id: 'hello', lines: [{ words: 'howToPlay' }] }] }
const pack = {
  kind: 'items',
  id: 'pack',
  kinds: [{ id: 'paper', label: 'gameName' }],
  items: [{ id: 'ticket', kind: 'paper', name: 'gameName', icon: 'bag', stack: 1 }],
}
function check(fields: object, items = true, sequences = true, extra: object[] = []) {
  const cwd = templateGame()
  const top = join(cwd, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(top, 'utf8'))
  manifest.extensions = ['talk', 'paths']
  if (sequences) manifest.extensions.push('sequences')
  if (items) manifest.extensions.push('items')
  writeFileSync(join(cwd, 'public/bag.png'), new Uint8Array([1]))
  manifest.assets.push({ id: 'bag', kind: 'image', path: 'bag.png' })
  for (const file of [
    paths,
    dialogue,
    ...(extra as { id: string; kind: string }[]),
    ...(items ? [pack] : []),
    { kind: 'sequence', id: 'board', ...fields },
  ]) {
    const path = `content/${file.id}.json`
    manifest.content.push({ id: file.id, kind: file.kind, path })
    writeFileSync(join(cwd, 'public', path), JSON.stringify({ format: 1, ...file }, null, 2))
  }
  writeFileSync(top, JSON.stringify(manifest))
  return cli(cwd, ['check'])
}
const cases: [object, number, string, string][] = [
  [
    { steps: [move], paths: 'dock-paths' },
    9,
    'The step moves "ferryman" to "bote", which the paths file "dock-paths" does not have.',
    'Use a place of "dock-paths". Did you mean "boat"?',
  ],
  [{ steps: [move] }, 7, 'A "move" step needs the file to name its paths.', 'Add "paths" with the id of a paths file.'],
  [
    { steps: [give] },
    8,
    'The step gives "tikcet", which no items file has.',
    'Use an item\'s id. Did you mean "ticket"?',
  ],
  [
    { steps: [say] },
    9,
    'The step says the card "thanks" of "ferry", which that file does not have.',
    'Use the id of a card in "ferry".',
  ],
  [
    { steps: [{ ...say, words: 'howToPlay' }] },
    9,
    'The step says both "words" and "card".',
    'Keep one: "words" for a spoken line, "card" for a talk in the box.',
  ],
  [
    { steps: [{ type: 'together', steps: [{ type: 'together', steps: [wait, wait] }, wait] }] },
    10,
    'A "together" is inside a "together".',
    'Put the inner steps in the outer one, or start a second sequence with "run".',
  ],
  [
    { steps: [{ type: 'call', name: 'camera.pan' }] },
    8,
    `The step calls "camera.pan". Steps that start with "camera." are the framework's, and it has none by that name.`,
    'Use a step the game registers, under a name of its own.',
  ],
  [
    { steps: [say], skippable: true },
    9,
    'The step says the card "thanks" of "ferry", which that file does not have.',
    'Use the id of a card in "ferry".',
  ],
  [
    { steps: [{ type: 'say', words: 'lostWord' }] },
    8,
    `The message "lostWord" is not in the game's messages.`,
    'Add it to messages/en.json, or use a message that is there.',
  ],
]
for (const [fields, line, message, fix] of cases)
  test('C29 ' + message, async () => {
    expect(await check(fields)).toEqual({ code: 1, said: `public/content/board.json, line ${line}: ${message} ${fix}` })
  })
test('A give step needs items listed', async () => {
  expect(await check({ steps: [give] }, false)).toEqual({
    code: 1,
    said: 'public/content/board.json, line 7: "items.give" needs the "items" extension. Add "items" to "extensions" in automata.json.',
  })
})

test('C106 sequence files require explicit opt-in', async () => {
  expect(await check({ steps: [wait] }, false, false)).toEqual({
    code: 1,
    said: 'public/automata.json, line 1: "sequence" files need the "sequences" extension. Add "sequences" to "extensions" in automata.json.',
  })
})
test('Check the sequence id inside a run action', async () => {
  const start = { type: 'custom', name: 'sequences.start', params: { id: 'lost' } }
  // oxlint-disable-next-line no-thenable -- rule actions
  const run = { type: 'run', then: [start] }
  expect(await check({ steps: [run] })).toEqual({
    code: 1,
    said: 'public/content/board.json, line 13: No sequence is named "lost". Use a listed sequence id.',
  })
})
test('Check speaker messages in spoken steps', async () => {
  expect(await check({ steps: [{ type: 'say', words: 'howToPlay', speaker: 'unknownGuide' }] })).toEqual({
    code: 1,
    said: `public/content/board.json, line 9: The speaker "unknownGuide" is not in the game's messages. Add the speaker's name to messages/en.json.`,
  })
})

test('CUT-3 check camera steps in a sequence', async () => {
  const cameraMove = { type: 'call', name: 'camera.move', params: { object: 'dock', seconds: 1.5 } }
  expect((await check({ steps: [cameraMove] })).code).toBe(0)
  expect(await check({ steps: [{ ...cameraMove, params: { ...cameraMove.params, seconds: 0 } }] })).toEqual({
    code: 1,
    said: 'public/content/board.json, line 11: "seconds" is invalid. Use more than 0 seconds.',
  })
})

test('CUT-3 camera mistakes point to their own fields', async () => {
  const around3D = { x: 0, y: 1, z: 2 }
  const steps = [
    { type: 'call', name: 'camera.cut', params: { object: 'dock', fieldOfView: 121 } },
    { type: 'call', name: 'camera.orbit', params: { degrees: 0, around3D, seconds: 2 } },
    { type: 'call', name: 'camera.rail', params: { rail: 'track', from: -1, seconds: 2 } },
    { type: 'call', name: 'camera.blend', params: { camera: 'yard', seconds: 601 } },
    { type: 'call', name: 'camera.reset', params: { extra: true } },
    { type: 'call', name: 'camera.cut', params: {} },
  ]
  const { said } = await check({ steps })
  expect(said.split('\n')).toEqual([
    'public/content/board.json, line 11: "fieldOfView" is invalid. Use at most 120 degrees.',
    'public/content/board.json, line 18: "degrees" is invalid. Use a nonzero angle from -720 to 720 degrees.',
    'public/content/board.json, line 32: "from" is invalid. Use a place from 0 onwards.',
    'public/content/board.json, line 41: "seconds" is invalid. Use at most 600 seconds.',
    'public/content/board.json, line 48: "extra" is unknown. Remove "extra".',
    'public/content/board.json, line 54: The camera shot is invalid. Give either "object" or both "position3D" and "target3D".',
  ])
})

for (const ending of [{ maxTicks: 3 }, { until: [{ id: 'seen', type: 'flag', name: 'seen', value: true }] }]) {
  const protectedStep = { id: 'protected', type: 'block', skippable: false, steps: [{ ...wait, id: 'playing' }] }
  const child = { format: 3, id: 'child', kind: 'sequence', steps: [protectedStep] }
  const branch = {
    id: 'trust',
    type: 'if',
    when: [],
    // oxlint-disable-next-line no-thenable -- sequence steps
    then: [protectedStep],
  }
  for (const inside of [protectedStep, branch, { id: 'sub', type: 'sequence', sequence: 'child' }]) {
    test('check rejects a protected ' + inside.type + ' inside ' + Object.keys(ending)[0], async () => {
      const group = { type: 'parallel', id: 'race', ...ending, lanes: [{ id: 'voice', steps: [inside] }] }
      const result = await check({ format: 3, steps: [group] }, true, true, [child])
      expect(result.code).toBe(1)
      expect(result.said).toContain('protected step')
      const valid = { ...group, lanes: [{ id: 'voice', steps: [{ ...wait, id: 'delay' }] }] }
      expect((await check({ format: 3, steps: [valid, inside] }, true, true, [child])).code).toBe(0)
    })
  }
}
