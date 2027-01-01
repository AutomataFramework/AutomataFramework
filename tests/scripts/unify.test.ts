import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { compare } from '../../scripts/characterization/compare.ts'
import { views } from '../../scripts/characterization/unify.ts'

const snapshot = (name: string) => JSON.parse(readFileSync('tests/characterization/' + name + '-unify.snap', 'utf8'))

test('the recorder includes both M4B pixel grids and all three standalone scattering skies', () => {
  const scenes = views(['looks', 'modern'])
  for (const pixel of ['low', 'high'])
    expect(scenes).toContainEqual({
      game: 'looks',
      look: 'vintage',
      variant: '0d/vintage-' + pixel + '-pixel',
      query: 'pixel=' + pixel,
      tiers: ['medium'],
    })
  for (const sky of ['day', 'sun', 'air'])
    expect(scenes).toContainEqual({
      game: 'modern',
      look: 'modern',
      variant: '1a/' + sky,
      query: 'sky=scattering',
      tiers: ['medium'],
    })
})

test('the coplanar preview matches the complete default Modern capture', () => {
  const { status, unit, ...frame } = snapshot('coplanar').frames['webgpu/coplanar/modern/medium']
  expect({ status, unit }).toEqual({ status: 'provisional', unit: 'M4B.3e' })
  const preview = JSON.parse(readFileSync('tests/characterization/frames.snap', 'utf8'))
  expect(frame).toEqual(preview.frames.coplanar)
})

test('U1a locks every 3D game, preset, tier and recorded M4B view on both backends', () => {
  const games = readdirSync('packages/examples-3d').filter((name) =>
    existsSync('packages/examples-3d/' + name + '/src/main.ts'),
  )
  games.push('sample-3d', 'starter-3d')
  const { frames, chromium } = snapshot('frames')
  const { graphs } = snapshot('graphs')
  const units = new Map([
    ['coplanar', 'M4B.3e'],
    ['corners', 'M4B.7g'],
    ['tinted-glass', 'M4B.2f'],
  ])
  for (const game of units.keys()) {
    const supplement = snapshot(game)
    expect(supplement.chromium).toBe(chromium)
    for (const [section, originals] of Object.entries({ frames, graphs })) {
      const additions = Object.keys(supplement[section])
      expect(additions).toHaveLength(16)
      for (const key of additions) {
        expect(key.split('/')[1]).toBe(game)
        expect(originals).not.toHaveProperty(key)
        originals[key] = supplement[section][key]
      }
    }
  }
  expect(chromium).toMatch(/^\d+\./)
  const keys = []
  for (const backend of ['webgpu', 'webgl2']) {
    for (const game of games)
      for (const look of ['vintage', 'modern'])
        for (const tier of ['low', 'medium', 'high', 'ultra']) keys.push([backend, game, look, tier].join('/'))
    for (const mode of ['painted', 'lamps', 'both']) keys.push(backend + '/looks/vintage/medium/0c/' + mode)
    for (const pixel of ['low', 'high']) keys.push(backend + '/looks/vintage/medium/0d/vintage-' + pixel + '-pixel')
    for (const sky of ['day', 'sun', 'air']) keys.push(backend + '/modern/modern/medium/1a/' + sky)
    for (const variant of [
      '1b/morning',
      '1b/noon',
      '1b/sunset',
      '1c/base',
      '1c/raised',
      '1c/turn',
      '1c/settled',
      '1e/layer',
    ])
      keys.push(backend + '/modern/modern/medium/' + variant)
    for (const variant of ['high/1e/high', 'ultra/1e/ultra', 'high/1e/plane'])
      keys.push(backend + '/modern/modern/' + variant)
  }
  compare('frames-unify.keys', keys.toSorted(), Object.keys(frames).toSorted())
  compare('graphs-unify.keys', keys.toSorted(), Object.keys(graphs).toSorted())
  const blankHashes = new Map<string, string>()
  const webgpuPresented: string[] = []
  for (const key of keys) {
    const frame = frames[key]
    const lowPixel = key.endsWith('/0d/vintage-low-pixel')
    expect(frame, key).toMatchObject({
      renderer: key.split('/')[0],
      width: lowPixel ? 427 : 640,
      height: lowPixel ? 240 : 360,
      status: 'provisional',
      unit: units.get(key.split('/')[1]!) ?? 'U1a',
    })
    for (const field of ['presented', 'colour', 'owner', 'depth']) expect(frame[field], key).toMatch(/^[a-f0-9]{64}$/)
    const dimensions = frame.width + 'x' + frame.height
    let blankHash = blankHashes.get(dimensions)
    if (!blankHash) {
      blankHash = createHash('sha256')
        .update(new Uint8Array(frame.width * frame.height * 4))
        .digest('hex')
      blankHashes.set(dimensions, blankHash)
    }
    expect(frame.presented, key).not.toBe(blankHash)
    if (frame.renderer === 'webgpu') webgpuPresented.push(frame.presented)
    expect(frame.passes, key).toBeArray()
    expect(frame.passes.length, key).toBeGreaterThan(0)
    for (const pass of frame.passes) expect(pass, key).toMatch(/\S/)
    const graph = graphs[key]
    expect(graph, key).toBeArray()
    expect(
      graph.map((node: { name: string }) => node.name),
      key,
    ).toContain('late-cards')
    for (const { name, reads, writes } of graph) {
      expect(name, key).toMatch(/\S/)
      for (const list of [reads, writes]) {
        expect(list, key).toBeArray()
        for (const resource of list) expect(resource, key).toMatch(/\S/)
      }
    }
  }
  expect(new Set(webgpuPresented).size).toBeGreaterThan(50)
  expect(frames['webgpu/looks/vintage/medium/0d/vintage-high-pixel'].presented).not.toBe(
    frames['webgpu/looks/vintage/medium'].presented,
  )
})
