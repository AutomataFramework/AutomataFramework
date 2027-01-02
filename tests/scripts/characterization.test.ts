import { readRgba } from '../../packages/3d/src/bake/read.ts'
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { pack } from '../../packages/3d/src/bake-write/write.ts'
import { bake } from '../../scripts/characterization/bakes.ts'
import { compare, compareCardFrame, compareFrame } from '../../scripts/characterization/compare.ts'
import { lateCardGames, lateCardPasses } from '../../scripts/characterization/driver.ts'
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

function expectProvisional(picture: { status: string }, name: string) {
  expect(picture.status, name).toBe('provisional')
}

test('every M4B picture names its provisional status and recording unit', () => {
  const files = readdirSync('tests/characterization').filter((file) => /^frames-m4b-\d+\.snap$/.test(file))
  expect(files).toContain('frames-m4b-0.snap')
  expect(files).toContain('frames-m4b-2.snap')
  expect(files).toContain('frames-m4b-3.snap')
  for (const file of files) {
    const record = snapshot(file.slice(0, -5))
    expect(record.frames, file).toBeObject()
    if (file === 'frames-m4b-2.snap')
      for (const renderer of ['webgl2', 'webgpu'])
        for (const shot of ['day', 'off', 'dusk', 'night'])
          expect(record.frames[renderer + '-reflections-' + shot]?.unit).toBe('M4B.2i-b')
    for (const group of ['frames', 'goldens', 'history', 'previous', 'mixes']) {
      for (const [name, picture] of Object.entries<{ status: string; unit: string; replaces?: string }>(
        record[group] ?? {},
      )) {
        const label = file + '/' + group + '/' + name
        expectProvisional(picture, label)
        const garden = file === 'frames-m4b-3.snap' && /^(webgpu|webgl2)-garden-/.test(name)
        const hall = file === 'frames-m4b-2.snap' && /^(webgpu|webgl2)-reflections-(off|day|dusk|night)$/.test(name)
        if (garden || hall) {
          expect(picture.unit, label).toBe(garden ? 'M4B.3e-b' : 'M4B.2i-b')
          const folder = garden
            ? 'docs/superpowers/audits/m4b-3-frames/M4B.3e-b/'
            : 'docs/superpowers/audits/m4b-2-frames/M4B.2i-b/'
          const png = readFileSync(folder + name + '.png')
          const { width, height, pixels } = readRgba(png)
          expect(picture).toMatchObject({
            renderer: name.split('-')[0],
            width,
            height,
            presented: Bun.CryptoHasher.hash('sha256', pixels, 'hex'),
          })
        } else expect(picture.unit, label).toMatch(/^M4B\.\d+[a-z]\d*$/)
        if ('replaces' in picture) expect(picture.replaces, label).toMatch(/^[a-f0-9]{64}$/)
      }
    }
  }
})

test('U2a records exactly the approved painted frames and their original hashes', () => {
  const audit = readFileSync('docs/superpowers/audits/u2a-frames/moved.md', 'utf8')
  const prior = Object.assign(
    {},
    ...[...audit.matchAll(/\x60{3}json\n([\s\S]+?)\x60{3}/g)].map((match) => JSON.parse(match[1]!)),
  )
  const saved = snapshot('frames-unify-2').frames
  const current = { ...snapshot('frames-m4b-0').frames, ...snapshot('frames-unify').frames }
  expect(Object.keys(prior)).toHaveLength(8)
  expect(Object.keys(saved).toSorted()).toEqual(Object.keys(prior).toSorted())
  for (const name of Object.keys(prior)) {
    expect(saved[name], name).toEqual({
      ...current[name],
      status: 'provisional',
      unit: 'U2a',
      replaces: prior[name].presented,
    })
  }
})

test('U2b records all three new post combinations on each backend', () => {
  const { mixes } = snapshot('frames-unify-2')
  const expected = ['webgpu', 'webgl2'].flatMap((renderer) =>
    ['retro-film', 'physical-screen', 'painted-film'].map((name) => renderer + '/post-board/' + name),
  )
  expect(Object.keys(mixes).toSorted()).toEqual(expected.toSorted())
  for (const name of expected)
    expect(mixes[name], name).toMatchObject({
      status: 'provisional',
      unit: 'U2b',
      renderer: name.split('/')[0],
      width: 640,
      height: 360,
      presented: expect.stringMatching(/^[a-f0-9]{64}$/),
    })
})

test('U2e records both post paths for each atmosphere on each backend', () => {
  const { atmosphere } = snapshot('frames-unify-2')
  const expected = ['webgpu', 'webgl2'].flatMap((renderer) =>
    ['screen', 'film'].flatMap((post) =>
      ['retro', 'painted', 'physical'].flatMap((lighting) => {
        const modes =
          lighting === 'physical'
            ? ['height', 'distance']
            : ['gradient', 'scattering', 'height', 'froxel', 'layer', 'volume', 'combined']
        return modes.map((mode) => renderer + '/atmosphere-board/' + [lighting, post, mode].join('-'))
      }),
    ),
  )
  expect(Object.keys(atmosphere).toSorted()).toEqual(expected.toSorted())
  for (const name of expected)
    expect(atmosphere[name], name).toMatchObject({
      status: 'provisional',
      unit: 'U2e',
      renderer: name.split('/')[0],
      width: 640,
      height: 360,
      presented: expect.stringMatching(/^[a-f0-9]{64}$/),
    })
})

test('U2c covers the grid on every forward program and records both backends', () => {
  const { grid } = snapshot('frames-unify-2')
  const programs: string[] = snapshot('shaders-unify')
  for (const renderer of ['webgpu', 'webgl2']) {
    const rows = programs.filter(
      (line) =>
        line.startsWith(renderer + ' | forward ') &&
        line.includes(' | VERTEX_SNAP | ') &&
        line.includes(' | AFFINE_WARP | '),
    )
    for (const kind of ['scene', 'decal', 'pond', 'mesh', 'splat', 'sprite', 'rain']) {
      const variants = rows.filter((line) => line.includes(' | forward ' + kind + ' | '))
      const lighting = variants.map((line) =>
        line.includes(' | PHYSICAL | ') ? 'physical' : line.includes(' | PAINTED | ') ? 'painted' : 'retro',
      )
      expect([...new Set(lighting)].toSorted(), renderer + ' ' + kind).toEqual(['painted', 'physical', 'retro'])
    }
    for (const picture of [
      'physical-on',
      'retro-on',
      'painted-on',
      'fade-on',
      'fade-mesh',
      'fade-splat',
      'fade-sprite',
      'grid-exact',
      'grid-table',
      'temporal-pan',
    ]) {
      const key = renderer + '/grid-board/' + picture
      const frame = grid[key]
      expect(frame, key).toMatchObject({
        status: 'provisional',
        unit: 'U2c',
        renderer,
        width: 640,
        height: 360,
      })
      expect(frame.presented, key).toMatch(/^[a-f0-9]{64}$/)
    }
  }
})

test('U2d records each shadow and water switch on both backends', () => {
  const { goldens } = snapshot('frames-unify-2')
  expect(Object.keys(goldens)).toHaveLength(52)
  for (const renderer of ['webgpu', 'webgl2']) {
    for (const lighting of ['retro', 'painted', 'physical']) {
      const names = ['off', 'map', 'cascades']
      if (lighting === 'physical') names.push('map-local')
      else
        names.push(
          'local',
          'lamp-only',
          'screen-dry',
          'screen-water',
          'screen-restored',
          'film-dry',
          'film-water',
          'film-restored',
        )
      for (const name of names) {
        const key = renderer + '/shadows-water-board/' + lighting + '-' + name
        const frame = goldens[key]
        expect(frame, key).toMatchObject({
          status: 'provisional',
          unit: 'U2d',
          renderer,
          width: 640,
          height: 360,
        })
        expect(frame.presented, key).toMatch(/^[a-f0-9]{64}$/)
        if (name.endsWith('-restored'))
          expect(frame.presented).toBe(goldens[key.replace('-restored', '-dry')].presented)
      }
    }
  }
})

test('unified and VC pictures name the recording unit and the hash they replace', () => {
  const files = readdirSync('tests/characterization')
    .filter((file) => /^frames-(unify.*|vc-.+)\.snap$/.test(file))
    .map((file) => file.slice(0, -5))
    .toSorted((left, right) => left.localeCompare(right, 'en', { numeric: true }))
  expect(files).toContain('frames-unify')
  type Picture = {
    status: string
    unit: string
    replaces?: string
    presented?: string
    frame?: string | { presented: string }
  }
  const prior = new Map<string, string>()
  for (const file of [
    'frames',
    'frames-a-24d',
    'frames-m4a-0',
    'frames-m4a-1',
    'frames-m4b-0',
    'frames-m4b-1',
    ...files,
  ]) {
    const record = snapshot(file)
    const check = files.includes(file)
    if (check) expect(record.frames, file).toBeObject()
    for (const group of ['previous', 'history', 'frames', 'goldens', 'mixes', 'atmosphere']) {
      for (const [name, picture] of Object.entries<Picture>(record[group] ?? {})) {
        const label = file + '/' + group + '/' + name
        const hash = typeof picture.frame === 'string' ? picture.frame : (picture.frame?.presented ?? picture.presented)
        if (check) {
          expectProvisional(picture, label)
          expect(picture.unit, label).toMatch(/^(U\d+[a-z]\d*|VC\.\d+)$/)
          expect(hash, label).toMatch(/^[a-f0-9]{64}$/)
          const previous = prior.get(name)
          if (previous && previous !== hash) expect(picture.replaces, label).toBe(previous)
          if ('replaces' in picture) {
            expect(picture.replaces, label).toMatch(/^[a-f0-9]{64}$/)
            expect(picture.replaces, label).not.toBe(hash)
          }
        }
        if (hash) prior.set(name, hash)
      }
    }
  }
})

test('each M4A.0 picture names its status, recording unit and replaced picture', () => {
  const { frames, goldens, history, previous: originals } = snapshot('frames-m4a-0')
  const previous = snapshot('frames-a-24d').frames
  const retained = Object.keys(frames).filter((name) => name in previous)
  const modern = [
    'modern',
    ...['webgl2', 'webgpu'].flatMap((backend) =>
      ['low', 'medium', 'high', 'ultra'].map((tier) => backend + '/modern/' + tier),
    ),
  ]
  expect(retained.toSorted()).toEqual(modern.toSorted())
  for (const name of retained) expect((history[name] ?? frames[name]).replaces).toBe(previous[name].presented)
  const shared = Object.keys(frames).filter((name) => frames[name].unit === 'M4A.0f2')
  expect(shared.toSorted()).toEqual(['props', ...modern].toSorted())
  expect(history.props.unit).toBe('M4A.0f1')
  for (const tier of ['high', 'ultra']) expect(history['webgpu/modern/' + tier].unit).toBe('M4A.0m')
  type Picture = { unit: string; status: string; replaces: string } & (
    { presented: string } | { frame: string | { presented: string } }
  )
  const current = { ...frames, ...goldens }
  const active = Object.entries<Picture>(current)
  const replaced = Object.entries<Picture>(history)
  const earlier = Object.entries<Picture>(originals)
  expect(replaced).toHaveLength(37)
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
    expectProvisional(picture, name)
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

test('M4A.0q2 records each new mix against its Chromium evidence and WebKit result', () => {
  const { mixes } = snapshot('frames-m4a-0')
  const directory = 'docs/superpowers/audits/m4a-0-frames/q2/'
  const read = (name: string) => JSON.parse(readFileSync(directory + name + '.json', 'utf8'))
  const webkit = read('webkit')
  const stills = Array.from({ length: 45 }, (_, index) => 'still-' + String(index + 1).padStart(2, '0'))
  const strips = ['plain', 'vintage', 'modern'].flatMap((look) =>
    ['low', 'medium', 'high', 'ultra'].map((tier) => look + '-' + tier),
  )
  const names = [...stills, ...strips].toSorted()
  expect(Object.keys(mixes).toSorted()).toEqual(names)
  expect(Object.keys(webkit.presented).toSorted()).toEqual(names)
  for (const name of names) {
    const evidence = read(name)
    const { status, unit, renderer, width, height, presented } = evidence
    expect(mixes[name], name).toEqual({ status, unit, renderer, width, height, presented })
    expect(status).toBe('provisional')
    expect(unit).toBe('M4A.0q2')
    expect([width, height]).toEqual(stills.includes(name) ? [1280, 720] : [1920, 900])
    expect(presented).toMatch(/^[a-f0-9]{64}$/)
    expect(webkit.presented[name]).toMatch(/^[a-f0-9]{64}$/)
    expect(evidence.trace.some((row: { draws: number }) => row.draws > 0)).toBe(true)
    expect(evidence.lowered.map((item: { pass: string }) => item.pass)).not.toContain('lighting')
    if (stills.includes(name)) {
      expect(evidence.look.lighting).toBe(evidence.request.lighting)
      expect(evidence.look.atmosphere).toBe(evidence.request.atmosphere)
    } else expect(evidence.request.name + '-' + evidence.request.quality).toBe(name)
  }
})

test('M4A.0g updates only the Vintage WebGL2 scene program in the four dry passes', () => {
  const { frames } = snapshot('frames-m4a-0')
  for (const tier of ['low', 'medium', 'high', 'ultra']) {
    const entry = frames['webgl2/vintage/' + tier]
    expect(entry.unit).toBe('M4A.0f1')
    const programs = entry.frame.passes.map((pass: string) => pass.split(' ')[0])
    expect(programs).toContain('b5897c818d136180567d15d2b92e6798ef497a52cde0a285cd681c217f7bc24b')
    expect(programs).not.toContain('edbe612a2416a22767333ba707cb1c948845882bbc2ae13124053eb574c034e2')
  }
})

const hash = (record: object) => Bun.CryptoHasher.hash('sha256', JSON.stringify(record), 'hex')

test('a host comparison checks both complete records and rejects drift on either side', () => {
  const reference = { presented: first, passes: ['render scene'] }
  const measured = { presented: second, passes: ['render scene'] }
  const host = { reference: hash(reference), measured: hash(measured) }
  compareFrame('sample', reference, measured, host)
  expect(() => compareFrame('sample', reference, measured)).toThrow('sample.presented')
  expect(() => compareFrame('sample', measured, measured, host)).toThrow('sample.reference')
  expect(() => compareFrame('sample', reference, { ...measured, passes: [] }, host)).toThrow('sample.measured')
  expect(() => compareFrame('sample', reference, undefined, host)).toThrow('sample differs')
  const { darwinArm64, frames } = snapshot('frames-m4a-0')
  expect(Object.keys(darwinArm64)).toHaveLength(37)
  const legacy = snapshot('frames-a-24d').frames
  const approved = snapshot('frames').frames
  for (const name of Object.keys(darwinArm64)) {
    const entry = frames[name]
    expect(entry?.unit).not.toBe('M4A.0f2')
    const { status: _status, unit: _unit, replaces: _replaces, ...record } = entry ?? {}
    const original = entry ? (entry.frame ?? record) : (legacy[name] ?? approved[name])
    expect(darwinArm64[name].reference, name).toBe(hash(original))
    expect(darwinArm64[name].measured, name).toMatch(/^[a-f0-9]{64}$/)
  }
})

test('the ten shared-material pictures use direct comparisons on every host', () => {
  const { frames, darwinArm64 } = snapshot('frames-m4a-0')
  const names = Object.keys(frames).filter((name) => frames[name].unit === 'M4A.0f2')
  expect(names).toHaveLength(10)
  for (const name of names) {
    const { status: _status, unit: _unit, replaces, ...record } = frames[name]
    expect(darwinArm64[name], name).toBeUndefined()
    expect('presented' in record, name).toBe(!('frame' in record))
    const frame = record.frame ?? record
    expect(() => compareFrame(name, frame, { ...frame, presented: replaces })).toThrow(name + '.presented')
  }
})

test('M4A.1m compares only the authored mesh frames directly and names the pictures they replace', () => {
  const previous = snapshot('frames-m4a-0')
  const { chromium, frames } = snapshot('frames-m4a-1')
  expect(chromium).toBe(previous.chromium)
  const legacy = snapshot('frames-a-24d').frames
  expect(
    Object.keys(frames)
      .filter((name) => !name.includes('/'))
      .toSorted(),
  ).toEqual([...lateCardGames].toSorted())
  expect(Object.keys(frames).toSorted()).toEqual([...lateCardPasses.keys()].toSorted())
  for (const [name, passes] of lateCardPasses) {
    const original = previous.frames[name] ?? legacy[name]
    const prior = (original.frame ?? original).presented
    const entry = frames[name]
    const { status, unit, replaces, ...frame } = entry
    expect({ status, unit, replaces }).toEqual({ status: 'provisional', unit: 'M4A.1m', replaces: prior })
    expect(frame.nodes.filter((row: { node: string }) => row.node === 'late-cards')).toEqual([
      { node: 'late-cards', passes, skipped: false },
    ])
    compareCardFrame(name, prior, entry, frame)
    expect(() => compareCardFrame(name, prior, { ...entry, replaces: first }, frame)).toThrow(name + '.replaces')
    expect(() => compareCardFrame(name, prior, entry, { ...frame, presented: first })).toThrow(name + '.presented')
  }
})
