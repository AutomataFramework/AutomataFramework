import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { cli } from '../../../../tools/tests/lib/tools.ts'
import room from '../../fixtures/play-room/room.json' with { type: 'json' }
import { goals } from '../../fixtures/play-room/game.ts'
import { areaLinks3D } from '../../../src/play/links.ts'

const names = ['life', 'levels', 'goals']
type Source = { id: string; kind: string }
async function check(extensions = names, scene: Source = room, ...extra: Source[]) {
  const cwd = mkdtempSync(join(tmpdir(), 'play-room-'))
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    for (const part of ['worlds', '3d', 'physics', 'extensions'])
      symlinkSync(resolve(import.meta.dirname, '../../../..', part), join(modules, part), 'junction')
    const folder = join(cwd, 'public')
    mkdirSync(join(folder, 'content'), { recursive: true })
    const assets = ['checkpoint', 'second'].map((id) => ({ id, kind: 'sound', path: id + '.wav' }))
    for (const { path } of assets) writeFileSync(join(folder, path), new Uint8Array([1]))
    const cellar = {
      format: 1,
      id: 'cellar',
      kind: 'places',
      doors: [{ id: 'stairs', to: 'cellar', arrive: 'stairs', position2D: { x: 0, y: 0 } }],
      checkpoints: [],
      signs: [],
    }
    const files = [scene, goals, cellar, ...extra]
    const content = files.map(({ id, kind }) => ({ id, kind, path: 'content/' + id + '.json' }))
    mkdirSync(join(cwd, 'messages'))
    writeFileSync(join(cwd, 'messages/en.json'), JSON.stringify({ Reach: 'Reach', Escape: 'Escape' }))
    for (const file of files) writeFileSync(join(folder, 'content', file.id + '.json'), JSON.stringify(file, null, 2))
    writeFileSync(
      join(folder, 'automata.json'),
      JSON.stringify({
        format: 1,
        id: 'test',
        name: 'Test',
        size: [320, 180],
        languages: ['en'],
        start: 'play',
        content,
        assets,
        extensions,
      }),
    )
    const { code: status, said } = await cli(cwd, ['check'])
    const lines = said.split('\n')
    return { status, text: lines.join('\n') }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
test('PHY-52 automata check accepts a complete room', async () => {
  const valid = await check()
  expect(valid.status, valid.text).toBe(0)
})

const region = { shape: 'sphere', radius: 1 }
const area = (area3D: object) => ({ components: { area3D } })
const exits = {
  format: 1,
  id: 'exits',
  kind: 'prefab3D',
  objects: [
    { id: 'gate', region, ...area({ kind: 'door', to: 'cellar', arrive: 'stairs' }) },
    { id: 'flag', region, ...area({ kind: 'win', goal: 'escape' }) },
    { id: 'empty' },
    { id: 'zone', region },
  ],
}
const harbour = {
  format: 1,
  id: 'harbour',
  kind: 'places',
  doors: [{ id: 'north', to: 'harbour', arrive: 'north', position2D: { x: 0, y: 0 } }],
  checkpoints: [],
  signs: [],
}
function instance(overrides: object) {
  return { ...room, objects: [{ id: 'east', prefab: 'exits', overrides }] }
}
for (const [target, patch, message] of [
  ['gate', { arrive: 'missing-door' }, 'Missing door "missing-door" in "cellar".'],
  ['gate', { to: 'harbour' }, 'Missing door "stairs" in "harbour".'],
  ['flag', { goal: 'missing-goal' }, 'Missing goal "missing-goal".'],
  ['empty', { kind: 'death' }, 'An area needs a region.'],
] as const)
  test('automata check locates the area override for ' + message, async () => {
    const scene = instance({ [target]: area(patch) })
    const line =
      JSON.stringify(scene, null, 2)
        .split('\n')
        .findIndex((row) => row.includes(JSON.stringify(Object.values(patch)[0]))) + 1
    const result = await check(names, scene, exits, harbour)
    expect(result.status, result.text).toBe(1)
    expect(result.text).toContain('content/room.json, line ' + line + ': ' + message)
  })

test('partial door and final overrides inherit the arrival, goal and regions through an inline prefab', async () => {
  const scene = {
    ...room,
    prefabs: {
      pair: {
        objects: [{ id: 'one', prefab: 'exits', overrides: { gate: area({ arrive: 'north', to: 'harbour' }) } }],
      },
    },
    objects: [
      {
        id: 'east',
        prefab: 'pair',
        overrides: {
          'one/gate': area({ kind: 'door', to: 'harbour' }),
          'one/flag': area({ kind: 'final' }),
          'one/zone': area({ kind: 'death' }),
        },
      },
    ],
  }
  const result = await check(names, scene, exits, harbour)
  expect(result.status, result.text).toBe(0)
})

test('a new area requires its extension even when the region is inherited', () => {
  const scene = instance({ zone: area({ kind: 'death' }) })
  const prefab = { ...exits, objects: [{ id: 'zone', region }] }
  const problems = areaLinks3D.problems({
    manifest: {
      format: 2,
      id: 'game',
      name: 'Game',
      size: [320, 180],
      languages: ['en'],
      start: 'play',
      orientations: 'both',
      fullscreen: 'optional',
      assets: [],
      extensions: [],
      content: [scene, prefab].map(({ id, kind }) => ({ id, kind, path: id + '.json' })),
    },
    files: { room: scene, exits: prefab },
  })
  expect(problems).toMatchObject([{ file: 'room.json', message: 'The death area needs "life".' }])
})

test('a broken goal inherited by an instance is reported once at the prefab field', async () => {
  const prefab = { ...exits, objects: [{ id: 'flag', region, ...area({ kind: 'win', goal: 'unknown' }) }] }
  const result = await check(names, instance({ flag: area({ fair: 2 }) }), prefab)
  const line =
    JSON.stringify(prefab, null, 2)
      .split('\n')
      .findIndex((row) => row.includes('"unknown"')) + 1
  expect(result.text.split('\n')).toHaveLength(1)
  expect(result.text).toContain('content/exits.json, line ' + line + ': Missing goal "unknown".')
})

test('an invalid component override asks for component fields', async () => {
  const result = await check(names, instance({ zone: area({ kind: 'door' }) }), exits)
  expect(result.text).toContain('Supply the required fields for "area3D".')
})
for (const missing of names)
  test('PHY-52 check names missing ' + missing, async () => {
    const result = await check(names.filter((name) => name !== missing))
    expect(result.status).toBe(1)
    expect(result.text).toContain('"' + missing + '"')
  })
for (const [name, field] of [
  ['cellar', 'level'],
  ['stairs', 'door'],
  ['escape', 'goal'],
] as const)
  test('PHY-52 check names missing ' + field, async () => {
    const broken = JSON.parse(JSON.stringify(room).replaceAll('"' + name + '"', '"unknown"'))
    const result = await check(names, broken)
    expect(result.status).toBe(1)
    expect(result.text).toContain(field === 'level' ? 'No places file named "unknown" is listed.' : 'Missing ' + field)
  })
test('PHY-52 landing feel and world play remain independent', () => {
  const root = resolve(import.meta.dirname, '../../../src')
  expect(readFileSync(join(root, 'play/play.ts'), 'utf8')).not.toContain('/feel.ts')
  expect(readFileSync(join(root, 'landing/feel.ts'), 'utf8')).not.toContain('/play.ts')
})
