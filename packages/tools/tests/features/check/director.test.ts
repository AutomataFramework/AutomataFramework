import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

function check(...files: { id: string; kind: string; [key: string]: unknown }[]) {
  const cwd = templateGame()
  const top = join(cwd, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(top, 'utf8'))
  manifest.extensions = ['talk', 'paths', 'goals', 'brains', 'sequences', 'director']
  for (const file of files) {
    const path = 'content/' + file.id + '.json'
    manifest.content.push({ id: file.id, kind: file.kind, path })
    writeFileSync(join(cwd, 'public', path), JSON.stringify({ format: 1, ...file }, null, 2))
  }
  writeFileSync(top, JSON.stringify(manifest))
  return cli(cwd, ['check'])
}
const story = { kind: 'director', id: 'story' }
test('check rejects empty phase conditions, dangling parents, cycles and impossible filters', async () => {
  const result = await check(
    {
      ...story,
      phases: [
        { id: 'storm', when: [] },
        { id: 'bell', parent: 'unknown' },
        { id: 'loop', parent: 'loop' },
      ],
    },
    {
      id: 'rules-gate',
      kind: 'rules',
      rules: [
        {
          id: 'gate',
          trigger: 'hit',
          filter: { effector: 'bridge' },
          when: [],
          // oxlint-disable-next-line no-thenable -- rule actions
          then: [{ type: 'addItem', name: 'key' }],
        },
      ],
    },
  )
  expect(result.code).toBe(1)
  for (const term of ['when', 'unknown parent', 'parent cycle', 'no "effector"']) expect(result.said).toContain(term)
})
test('check reports unknown ranges inside groups, goals, sequences, schedules and phase requests', async () => {
  const result = await check(
    {
      ...story,
      phases: [{ id: 'storm', enter: [{ id: 'go', type: 'custom', name: 'phase', params: { phase: 'missing' } }] }],
    },
    { kind: 'worldState', id: 'world', qualities: [{ id: 'trust', type: 'number', label: 'Trust', start: 0 }] },
    {
      kind: 'mission',
      id: 'journey',
      label: 'Journey',
      beats: [
        {
          id: 'visit',
          label: 'Visit',
          goal: 'help',
          sequence: 'welcome',
          doneWhen: [
            {
              id: 'both',
              type: 'all',
              of: [
                { id: 'friend', type: 'named', name: 'trust', is: 'friend' },
                { id: 'missing', type: 'named', name: 'honour', is: 'high' },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: 'brain',
      id: 'guard',
      near: { steps: 2, stepSize: 1 },
      dayTicks: 24,
      schedule: 'missing',
      wants: [{ id: 'rest', score: 1, tree: { type: 'wait', ticks: 2 } }],
    },
  )
  expect(result.code).toBe(1)
  for (const term of [
    'Unknown range "friend"',
    'Unknown numeric quality "honour"',
    'Unknown goal "help"',
    'Unknown sequence "welcome"',
    'Unknown schedule "missing"',
    'Unknown phase "missing"',
  ])
    expect(result.said).toContain(term)
})
test('check only warns about phases outside the starting, conditional and requested branches', async () => {
  const result = await check(
    { ...story, phases: [{ id: 'storm', parent: 'act' }, { id: 'act' }, { id: 'bell' }, { id: 'lost' }] },
    {
      kind: 'sequence',
      format: 3,
      id: 'go',
      steps: [{ id: 'ask', type: 'call', name: 'phase', params: { phase: 'bell' } }],
    },
  )
  expect(result.said).toContain('"lost"')
  expect(result.said).not.toContain('"act"')
  expect(result.said).not.toContain('"bell"')
  expect(result.code).toBe(0)
})

test('check locates missing music states, sounds and numeric qualities in phases, bands and calls', async () => {
  const result = await check(
    {
      ...story,
      phases: [{ id: 'home', music: 'unknown-phase' }],
      pacing: {
        quality: 'danger',
        raise: [],
        fallPerSecond: 0,
        bands: [
          {
            id: 'rest',
            label: 'Rest',
            from: 0,
            // oxlint-disable-next-line no-thenable -- band actions
            then: [{ id: 'ask', type: 'custom', name: 'music', params: { state: 'unknown-band' } }],
          },
        ],
      },
    },
    {
      id: 'score',
      kind: 'music',
      states: [{ id: 'wind', layers: [{ id: 'gust', sound: 'missing', quality: 'fear' }] }],
    },
    {
      id: 'change',
      kind: 'sequence',
      format: 3,
      steps: [{ id: 'ask', type: 'call', name: 'music', params: { state: 'unknown-call' } }],
    },
  )
  expect(result.code).toBe(1)
  for (const name of ['unknown-phase', 'unknown-band', 'unknown-call'])
    expect(result.said).toContain('Unknown music state "' + name + '"')
  for (const name of ['danger', 'fear']) expect(result.said).toContain('Unknown numeric quality "' + name + '"')
  expect(result.said).toContain('Unknown sound "missing"')
})

test('check rejects out-of-order pacing bands and negative music fades', async () => {
  const result = await check(
    {
      ...story,
      phases: [{ id: 'home' }],
      pacing: {
        quality: 'danger',
        raise: [],
        fallPerSecond: 1,
        bands: [
          { id: 'rest', label: 'Rest', from: 0 },
          { id: 'peak', label: 'Peak', from: 0 },
        ],
      },
    },
    { id: 'score', kind: 'music', fadeSeconds: -1, states: [{ id: 'wind', layers: [{ id: 'gust', sound: 'wind' }] }] },
  )
  expect(result.code).toBe(1)
  expect(result.said).toContain('higher threshold')
  expect(result.said).toContain('fadeSeconds')
})

test('check reports a mission named by the manifest whose file is missing', async () => {
  const cwd = templateGame()
  const top = join(cwd, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(top, 'utf8'))
  manifest.extensions = ['talk', 'paths', 'goals', 'sequences', 'director']
  manifest.content.push({ kind: 'mission', id: 'lost', path: 'content/lost.json' })
  writeFileSync(top, JSON.stringify(manifest))
  const result = await cli(cwd, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('lost.json')
})

test('a dialogue line can request a phase without making other phases reachable', async () => {
  const request = { type: 'custom', name: 'phase', params: { phase: 'p2' } }
  const result = await check(
    { ...story, phases: [{ id: 'p1' }, { id: 'p2' }, { id: 'lost' }] },
    {
      kind: 'dialogue',
      id: 'welcome',
      // oxlint-disable-next-line no-thenable -- rule actions
      cards: [{ id: 'hello', lines: [{ words: 'howToPlay', then: [request] }] }],
    },
  )
  expect(result.code).toBe(0)
  expect(result.said).toContain('"lost" in "story" is unreachable')
  expect(result.said).not.toContain('"p2"')
})

test('check rejects unknown music states and stingers and invalid beat counts', async () => {
  const states = [{ id: 'river', layers: [{ id: 'layer', sound: 'wind' }] }]
  const tempo = { beatsPerMinute: 120, beatsPerBar: 4 }
  const row = { id: 'go', from: '*', to: 'river', at: 'bar', stinger: 'lost-bell' }
  const score = { kind: 'music', tempo, states, transitions: [row] }
  const voice = { wave: 'sine', hertz: { from: 220, to: 220 }, seconds: { attack: 0, hold: 1, release: 0 } }
  const valid = await check(
    { ...score, id: 'score', transitions: [{ ...row, stinger: 'bell' }] },
    { kind: 'sound', id: 'bell', voice },
    { kind: 'sound', id: 'wind', voice },
  )
  expect(valid.code, valid.said).toBe(0)
  const result = await check(
    { ...score, id: 'cue' },
    { ...score, id: 'bad-tempo', tempo: { beatsPerMinute: -1, beatsPerBar: 0 } },
    { ...score, id: 'bad-route', transitions: [{ ...row, from: 'gone', to: 'missing' }] },
    { ...score, id: 'bad-fade', transitions: [{ ...row, fadeBeats: -0.1 }] },
  )
  expect(result.code).toBe(1)
  for (const name of ['gone', 'missing', 'lost-bell', 'beatsPerMinute', 'beatsPerBar', 'fadeBeats'])
    expect(result.said, name).toContain(name)
})
