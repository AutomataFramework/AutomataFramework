import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { builtScene, decodeShards } from '@automataframework/3d/scene'
import { glb } from '../../../../3d/tests/lib/glb.ts'
import { buildEnvironment, checkBuiltEnvironment, coarseBakeProfile } from '../../../src/environment/build.ts'
import { project } from './environment.ts'

test('absent means equal bytes before and after a scene opts into fracture', async () => {
  using game = project()
  const original = game.build()
  expect(Object.keys(original).toSorted()).toEqual([
    'colliders.json',
    'light.bin',
    'manifest.json',
    'shell.glb',
    'world.json',
  ])
  const first = game.build(8)
  expect(checkBuiltEnvironment(game.cwd, game.content, coarseBakeProfile)).toEqual([])
  for (const [name, bytes] of Object.entries(original)) if (name !== 'manifest.json') expect(first[name]).toEqual(bytes)
  const { built } = await builtScene(
    async (paths) =>
      Object.fromEntries(
        paths.map((path) => {
          const bytes = readFileSync(join(game.root, path))
          return [path, path.endsWith('.json') ? JSON.parse(bytes.toString()) : bytes]
        }),
      ),
    'yard',
  )
  const shards = built.shards!.get('panel')!
  expect(shards).toHaveLength(8)
  expect(Math.abs(shards.reduce((sum, cell) => sum + cell.volume, 0) / 0.75 - 1)).toBeLessThan(1e-4)
  for (const shard of shards) {
    expect(shard.centre.z).toBeGreaterThan(9.9375)
    expect(shard.centre.z).toBeLessThan(10.0625)
    for (const face of shard.faces) expect(face.material).toBe(face.cap ? 'chalk' : 'brick')
  }
  const next = game.build(64)['shards.panel.bin']!
  expect(decodeShards(next)).toHaveLength(64)
  const fixture = new URL('./environment.ts', import.meta.url)
  const script = "import {record} from '" + fixture.href + "'; process.stdout.write(record())"
  expect(execFileSync('node', ['--input-type=module', '-e', script])).toEqual(next)
  expect(game.build()).toEqual(original)
}, 30000)

test('a prefab instance bakes its own transformed cells and tracks changes to its source', () => {
  using game = project()
  const prefab = { id: 'frame', kind: 'prefab3D', path: 'frame.json' }
  const content = [...game.content, prefab]
  writeFileSync(join(game.root, 'automata.json'), JSON.stringify({ content }))
  const objects = [{ id: 'east', prefab: 'frame', position3D: { x: 7, y: 0, z: 0 } }]
  writeFileSync(join(game.root, 'room.json'), JSON.stringify({ kind: 'scene3D', format: 2, id: 'room', objects }))
  function write(seed: number) {
    const components = { fracture3D: { cells: 4, seed, inside: 'chalk' } }
    writeFileSync(
      join(game.root, prefab.path),
      JSON.stringify({ kind: 'prefab3D', format: 1, id: 'frame', objects: [{ id: 'panel', components }] }),
    )
  }
  write(7)
  expect(buildEnvironment(game.cwd, 'yard', coarseBakeProfile)).toEqual({ ok: true, value: ['yard'] })
  const cells = decodeShards(readFileSync(join(game.root, 'built/yard/shards.east.panel.bin')))
  expect(cells).toHaveLength(4)
  expect(cells.every(({ centre }) => centre.x > 6.5 && centre.x < 7.5)).toBe(true)
  write(8)
  expect(checkBuiltEnvironment(game.cwd, content, coarseBakeProfile)).toHaveLength(1)
})

test('two breakable objects sharing one model bake separate shards and list the source once', () => {
  using game = project()
  const assets = [{ id: 'crate', kind: 'model3D', path: 'crate.glb' }]
  writeFileSync(join(game.root, 'automata.json'), JSON.stringify({ content: game.content, assets }))
  writeFileSync(join(game.root, 'crate.glb'), glb())
  const components = { fracture3D: { cells: 4, seed: 7, inside: 'wood' } }
  const objects = ['east', 'west'].map((id, index) => ({
    id,
    model: 'crate',
    components,
    position3D: { x: index * 5, y: 0, z: 0 },
  }))
  writeFileSync(join(game.root, 'room.json'), JSON.stringify({ kind: 'scene3D', format: 2, id: 'room', objects }))
  expect(buildEnvironment(game.cwd, 'yard', coarseBakeProfile)).toEqual({ ok: true, value: ['yard'] })
  const folder = join(game.root, 'built/yard')
  const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'))
  expect(manifest.sources.filter(({ path }: { path: string }) => path === 'public/crate.glb')).toHaveLength(1)
  for (const { id } of objects)
    expect(decodeShards(readFileSync(join(folder, 'shards.' + id + '.bin')))).toHaveLength(4)
})
