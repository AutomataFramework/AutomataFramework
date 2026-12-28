import { expect, test } from 'bun:test'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { pack } from '../../packages/3d/src/bake-write/write.ts'
import { bake } from '../../scripts/characterization/bakes.ts'
import { compare } from '../../scripts/characterization/compare.ts'
import { plainData } from '../../scripts/characterization/plain-data.ts'
import { alone } from '../../scripts/select-browser-tests.ts'

const first = 'a'.repeat(64)
const second = 'b'.repeat(64)

test('a changed light coefficient moves the digest and a changed stamp does not', () => {
  const input = Buffer.alloc(80)
  input.write('LITE', 32)
  input.writeFloatLE(0.75, 76)
  const before = bake('light.bin', input)
  for (const at of [0, 31]) {
    const changed = Buffer.from(input)
    changed[at] = 1
    const after = bake('light.bin', changed)
    expect(after.digest).toBe(before.digest)
    expect(after.stamps).not.toEqual(before.stamps)
  }
  input.writeFloatLE(0.5, 76)
  expect(bake('light.bin', input).digest).not.toBe(before.digest)
  input.writeFloatLE(0.75, 76)
  input[32] = 0
  expect(bake('light.bin', input).digest).not.toBe(before.digest)
  expect(() => bake('light.bin', Buffer.alloc(32))).toThrow()
})

test('GLB source stamps exclude neither splat points nor the binary chunk', () => {
  function figure(stamp: string, points = first, byte = 0) {
    const extras = {
      automataAuthor: { baseSha256: stamp, recipeSha256: stamp },
      automataBake: { source: stamp, points },
    }
    const bytes = pack({ asset: { version: '2.0', extras } }, Buffer.alloc(4, byte))
    return bake('figure.splat.glb', Buffer.from(bytes))
  }
  const before = figure(first)
  expect(Object.keys(before.stamps)).toHaveLength(3)
  expect(figure(second).digest).toBe(before.digest)
  expect(figure(first, second).digest).not.toBe(before.digest)
  expect(figure(first, first, 1).digest).not.toBe(before.digest)
})

test('only the stamps of each manifest kind are masked, leaving all other bytes intact', () => {
  for (const [file, fields] of [
    [
      'manifest.json',
      (stamp: string) => ({
        revision: stamp,
        pictures: stamp,
        kits: stamp,
        palette: stamp,
        sha256: stamp,
        sources: [{ sha256: stamp }],
        outputs: [{ sha256: stamp }],
      }),
    ],
    [
      'sign.manifest.json',
      (stamp: string) => ({
        source: { sha256: stamp, faces: [stamp, stamp] },
        optionsHash: stamp,
        outputs: [{ sha256: stamp }],
      }),
    ],
    ['world.json', (stamp: string) => ({ revision: stamp })],
    ['colliders.json', (stamp: string) => ({ revision: stamp })],
  ] as const) {
    function record(stamp: string, value = first, space = '') {
      return bake(
        file,
        Buffer.from(JSON.stringify({ name: 'café', ...fields(stamp), other: { sha256: value } }) + space),
      )
    }
    const before = record(first)
    expect(record(second).digest).toBe(before.digest)
    expect(record(second).stamps).not.toEqual(before.stamps)
    expect(record(first, second).digest).not.toBe(before.digest)
    expect(record(first, first, ' ').digest).not.toBe(before.digest)
  }
})

test('S21 reports the first path to shared data, cycles, invalid numbers and non-data values', () => {
  const player = { id: 1 }
  const enemies = [{}, {}, { target: player }]
  expect(plainData({ player, enemies }, 'yard')).toEqual([
    'yard.enemies[2].target is the same object as yard.player. Store its name or its entity.',
  ])
  const cycle: unknown[] = []
  cycle.push(cycle)
  expect(plainData(cycle, 'loop')[0]).toStartWith('loop[0] is the same object as loop.')
  class Monster {
    health = 1
  }
  for (const value of [new Monster(), new Map(), new Set(), () => 1, NaN, Infinity, -Infinity, 1n, Symbol()]) {
    expect(plainData({ party: [value] }, 'yard')[0]).toStartWith('yard.party[0] is ')
  }
  expect(plainData([0, 1, true, null, undefined, { a: [], b: [] }], 'ok')).toEqual([])
})

const snapshot = (name: string) => JSON.parse(readFileSync('tests/characterization/' + name + '.snap', 'utf8'))

test('every playable game has a tick trace, S21 result, frame and isolated timing', () => {
  const names = [
    ...readdirSync('packages/examples-3d').filter((name) =>
      existsSync('packages/examples-3d/' + name + '/src/main.ts'),
    ),
    'starter',
    'starter-3d',
    'sample-3d',
    'shell',
  ].toSorted()
  const states = snapshot('states')
  const findings = snapshot('plain-data')
  const { frames } = snapshot('frames')
  const { times } = snapshot('times')
  for (const section of [states, findings, times]) expect(Object.keys(section).toSorted()).toEqual(names)
  for (const name of names) {
    expect(states[name]).toHaveLength(13)
    expect(Array.isArray(findings[name])).toBe(true)
    expect(frames[name].presented).toMatch(/^[a-f0-9]{64}$/)
    expect(times[name].tickMs).toBeGreaterThan(0)
    expect(times[name].frameMs).toBeGreaterThan(0)
  }
  expect(alone['shell/tests/journeys/characterization.spec.ts']).toBe('2026-12-22-characterization-times.md')
  for (const backend of ['webgpu', 'webgl2'])
    for (const look of ['plain', 'automata', 'vintage', 'modern'])
      for (const tier of ['low', 'medium', 'high', 'ultra']) {
        const frame = frames[[backend, look, tier].join('/')]
        expect(frame.renderer).toBe(backend)
        expect(frame.passes.length).toBeGreaterThan(0)
        for (const field of ['presented', 'colour', 'owner', 'depth']) expect(frame[field]).toMatch(/^[a-f0-9]{64}$/)
      }
})

test('a changed record names the first divergent tick, shader, pass or public entry', () => {
  for (const name of ['states', 'frames', 'shaders', 'journeys', 'api', 'digests', 'stamps', 'plain-data']) {
    const record = snapshot(name)
    const key = Object.keys(record)[0]!
    const changed = structuredClone(record)
    changed[key] = null
    expect(() => compare(name, record, changed)).toThrow(name + '.' + key + ' differs')
  }
  expect(() => compare('states', { yard: ['a', 'b'] }, { yard: ['a', 'c'] })).toThrow('states.yard.1 differs')
})

test('M4A.0f1 keeps the Modern gallery and all eight quality captures', () => {
  const { frames } = snapshot('frames-a-24d')
  const pictures = Object.keys(frames)
    .filter((name) => name.includes('modern'))
    .toSorted()
    .map((name) => frames[name].presented)
  expect(pictures).toHaveLength(9)
  expect(Bun.CryptoHasher.hash('sha256', JSON.stringify(pictures), 'hex')).toBe(
    '0424d9f5a45054d22b1eaab4f44c323ce8f0f6268e9a161a8f2a7654b8c75c2e',
  )
})

test('each M4A.0 picture names its status, recording unit and replaced picture', () => {
  const { frames, goldens, history, previous: originals } = snapshot('frames-m4a-0')
  const previous = snapshot('frames-a-24d').frames
  const retained = Object.keys(frames).filter((name) => name in previous)
  expect(retained.toSorted()).toEqual(['webgpu/modern/high', 'webgpu/modern/ultra'])
  for (const name of retained) expect(frames[name].replaces).toBe(previous[name].presented)
  type Picture = { unit: string; status: string; replaces: string } & (
    { presented: string } | { frame: string | { presented: string } }
  )
  const current = { ...frames, ...goldens }
  const active = Object.entries<Picture>(current)
  const replaced = Object.entries<Picture>(history)
  const earlier = Object.entries<Picture>(originals)
  expect(replaced).toHaveLength(34)
  expect(earlier).toHaveLength(7)
  for (const [name, picture] of [...replaced, ...earlier]) {
    const frame = 'frame' in picture ? picture.frame : picture
    const next = picture === originals[name] ? (history[name] ?? current[name]) : current[name]
    expect(next.replaces).toBe(typeof frame === 'string' ? frame : frame.presented)
  }
  const pictures = [...active, ...replaced, ...earlier]
  expect(pictures.filter(([, picture]) => picture.unit === 'M4A.0i')).toHaveLength(7)
  const vintage = active.filter(([, picture]) => picture.unit === 'M4A.0f1').map(([name]) => name)
  const expected = [
    'camera',
    'capsule',
    'looks',
    'orbit',
    'physics',
    'pose',
    'props',
    'sectors',
    'troupe',
    'world',
    'starter-3d',
  ]
  for (const backend of ['webgl2', 'webgpu']) {
    for (const quality of ['low', 'medium', 'high', 'ultra']) expected.push(backend + '/vintage/' + quality)
    expected.push(backend + '/courtyard/1280x720', backend + '/reduced-motion/640x360')
    for (const size of [
      '1080x810',
      '1280x720',
      '1537x865',
      '1920x1080',
      '360x640',
      '390x844',
      '640x360',
      '720x1280',
      '810x1080',
      '844x390',
    ])
      expected.push(backend + '/dusk/' + size)
  }
  expect(vintage.toSorted()).toEqual(expected.toSorted())
  expect(pictures.filter(([, picture]) => picture.unit === 'M4A.0c')).toHaveLength(32)
  expect(pictures.filter(([, picture]) => picture.unit === 'M4A.0d')).toHaveLength(2)
  expect(pictures.filter(([, picture]) => picture.unit === 'M4A.0h')).toHaveLength(7)
  expect(Object.keys(goldens).filter((name) => goldens[name].unit === 'M4A.0n')).toEqual(['statue.txt', 'crate.txt'])
  const outlines = pictures.filter(([, picture]) => picture.unit === 'M4A.0n').map(([name]) => name)
  expect(outlines.toSorted()).toEqual([
    'crate.txt',
    'statue.txt',
    ...['webgl2', 'webgpu'].flatMap((backend) =>
      ['high', 'low', 'medium', 'ultra'].map((tier) => backend + '/automata/' + tier),
    ),
  ])
  const changed = pictures.filter(([, picture]) => picture.unit === 'M4A.0m').map(([name]) => name)
  expect(changed.toSorted()).toEqual(
    ['webgl2/vintage', 'webgpu/modern', 'webgpu/vintage'].flatMap((look) => [look + '/high', look + '/ultra']),
  )
  for (const [name, picture] of pictures) {
    expect(picture.status, name).toBe('provisional')
    expect(picture.unit, name).toMatch(/^M4A\.0[a-z]\d*$/)
    const frame = 'frame' in picture ? picture.frame : picture
    const hash = typeof frame === 'string' ? frame : frame.presented
    expect(hash, name).toMatch(/^[a-f0-9]{64}$/)
    expect(picture.replaces, name).toMatch(/^[a-f0-9]{64}$/)
    expect(hash, name).not.toBe(picture.replaces)
  }
  for (const name of ['statue.txt', 'crate.txt'])
    expect(Bun.CryptoHasher.hash('sha256', readFileSync('packages/3d/tests/goldens/' + name), 'hex')).toBe(
      goldens[name].frame,
    )
})
