import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { firstUid } from '@automataframework/core'
import { cli, templateGame } from '../../lib/tools.ts'

const master = { id: 'master', label: 'Master' }
const voice = { id: 'voice', label: 'Voice', to: 'master' }
const leaf = { voice: { wave: 'sine', hertz: { from: 200, to: 200 }, seconds: { attack: 0, hold: 1, release: 0 } } }

function check(buses: object[] | undefined, sounds: Record<string, object> = {}) {
  const cwd = templateGame()
  const manifest = join(cwd, 'public/automata.json')
  const game = JSON.parse(readFileSync(manifest, 'utf8'))
  function add(kind: string, id: string, path: string, value: object) {
    const uid = firstUid(kind, id)
    const file = join(cwd, 'public', path)
    game.content.push({ id, kind, path, uid })
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify({ format: 1, id, uid, kind, ...value }, null, 2) + '\n')
  }
  if (buses) add('audioBusLayout', 'audio', 'config/audio.json', { buses })
  for (const [id, value] of Object.entries(sounds)) add('sound', id, 'content/' + id + '.json', value)
  writeFileSync(manifest, JSON.stringify(game, null, 2) + '\n')
  return cli(cwd, ['check'])
}

test('check accepts a nested source on a custom bus and keeps the original buses without a layout', async () => {
  const nested = await check([master, voice], {
    step: { ...leaf, bus: 'voice' },
    pool: { source: { type: 'randomizer', pool: [{ id: 'first', sound: 'step' }] } },
    list: { source: { type: 'playlist', order: 'shuffle', sounds: [{ id: 'next', sound: 'pool' }] } },
  })
  expect(nested.code, nested.said).toBe(0)
  const original = await check(undefined, { wind: { ...leaf, bus: 'background' } })
  expect(original.code, original.said).toBe(0)
})
test.each([
  [[], 'Missing master'],
  [[master, master], 'master'],
  [[master, voice, voice], 'voice'],
  [[{ ...master, to: 'voice' }, voice], 'master bus has an output'],
  [[master, { ...voice, to: 'lost' }], 'lost'],
  [[master, { ...voice, to: 'speech' }, { id: 'speech', label: 'Speech', to: 'voice' }], 'voice -> speech -> voice'],
] as [object[], string][])('check rejects broken bus routing %#', async (buses, message) => {
  const result = await check(buses)
  expect(result.code).toBe(1)
  expect(result.said).toContain(message)
})

test('check rejects unknown buses, empty lists, missing sounds and mixed source cycles', async () => {
  const invalid = await check(undefined, { line: { ...leaf, bus: 'voice' } })
  expect(invalid.said).toContain('Unknown audio bus "voice"')
  const result = await check([master], {
    line: { ...leaf, bus: 'background' },
    first: { source: { type: 'randomizer', pool: [{ id: 'next', sound: 'second' }] } },
    second: {
      source: {
        type: 'playlist',
        order: 'sequence',
        sounds: [
          { id: 'back', sound: 'first' },
          { id: 'missing', sound: 'lost' },
        ],
      },
    },
    pool: { source: { type: 'randomizer', pool: [] } },
    list: { source: { type: 'playlist', order: 'sequence', sounds: [] } },
  })
  expect(result.code).toBe(1)
  for (const text of ['background', 'first -> second -> first', 'lost', 'pool.json', 'list.json'])
    expect(result.said).toContain(text)
})

test('check validates stem and clip lists, timing, references and cycles through stingers', async () => {
  const tempo = { beatsPerMinute: 120, beatsPerBar: 4 }
  const change = { id: 'switch', from: '*', to: 'lead', at: 'bar', stinger: 'chime' }
  const source = {
    type: 'interactive',
    tempo,
    start: 'lead',
    clips: [{ id: 'lead', sound: 'note' }],
    transitions: [change],
  }
  const stems = { type: 'synchronized', stems: [{ id: 'left', sound: 'note' }] }
  const valid = await check(undefined, { note: leaf, chime: leaf, band: { source: stems }, score: { source } })
  expect(valid.code, valid.said).toBe(0)
  const result = await check(undefined, {
    note: leaf,
    band: { source: { ...stems, stems: [{ id: 'left', sound: 'score' }] } },
    score: { source: { ...source, transitions: [{ ...change, stinger: 'band' }] } },
    empty: { source: { ...stems, stems: [] } },
    silent: { source: { ...source, clips: [] } },
    missing: { source: { ...source, start: 'other', transitions: [{ ...change, from: 'old', to: 'new' }] } },
    wrong: { source: { ...source, tempo: { beatsPerMinute: 0, beatsPerBar: 0.5 } } },
    negative: { source: { ...source, transitions: [{ ...change, fadeBeats: -1 }] } },
    dangling: { source: { ...source, clips: [{ id: 'lead', sound: 'lost-clip' }] } },
    absent: { source: { ...stems, stems: [{ id: 'left', sound: 'lost-stem' }] } },
  })
  expect(result.code).toBe(1)
  for (const name of [
    'band -> score -> band',
    'empty.json',
    'silent.json',
    'other',
    'old',
    'new',
    'beatsPerMinute',
    'beatsPerBar',
    'fadeBeats',
    'lost-clip',
    'lost-stem',
    'chime',
  ])
    expect(result.said, name).toContain(name)
})
