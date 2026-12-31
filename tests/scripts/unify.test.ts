import { expect, test } from 'bun:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { compare } from '../../scripts/characterization/compare.ts'

const snapshot = (name: string) => JSON.parse(readFileSync('tests/characterization/' + name + '-unify.snap', 'utf8'))

test('U1a locks every 3D game, preset, tier and M4B view on both backends', () => {
  const games = readdirSync('packages/examples-3d').filter((name) =>
    existsSync('packages/examples-3d/' + name + '/src/main.ts'),
  )
  games.push('sample-3d', 'starter-3d')
  const { frames, chromium } = snapshot('frames')
  const { graphs } = snapshot('graphs')
  expect(chromium).toMatch(/^\d+\./)
  const keys = []
  for (const backend of ['webgpu', 'webgl2']) {
    for (const game of games)
      for (const look of ['vintage', 'modern'])
        for (const tier of ['low', 'medium', 'high', 'ultra']) keys.push([backend, game, look, tier].join('/'))
    for (const mode of ['painted', 'lamps', 'both']) keys.push(backend + '/looks/vintage/medium/0c/' + mode)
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
  for (const key of keys) {
    const frame = frames[key]
    expect(frame, key).toMatchObject({
      renderer: key.split('/')[0],
      width: 640,
      height: 360,
      status: 'provisional',
      unit: 'U1a',
    })
    for (const field of ['presented', 'colour', 'owner', 'depth']) expect(frame[field], key).toMatch(/^[a-f0-9]{64}$/)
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
})
