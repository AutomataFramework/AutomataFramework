import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { createSimulationHost, type PipelineManifest, type Shading } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { warmLooks } from '../../../src/stage/pipelines/warm.ts'
import { sources as modern } from '../../../src/modern/look/nodes.ts'
import { sources as vintage } from '../../../src/vintage/look/nodes.ts'
import recorded from '../../../src/stage/pipelines/looks.json' with { type: 'json' }
import { material3D, drawBox3D, drawScene3D } from '../../../src/index.ts'
import { compose3D, resolveScene3D, scene3D } from '../../../src/scene.ts'
import { effectComponents3D } from '../../../src/effects/lighting.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { statue } from '../splat-surface/statue.ts'
import brick from '../../../presets/materials/brick.json' with { type: 'json' }

const modes: Shading[] = ['lit', 'unlit', 'raw']
const position3D = { x: 0, y: 0, z: 0 }
const projection = compose3D(position3D)

test('S30 materials and scene overrides round-trip without adding a mode to old files', () => {
  expect(effectComponents3D.material3D.shape.shading.meta()?.['x-automata']).toEqual({ label: 'Shading' })
  for (const shading of modes) {
    const file = { ...brick, shading }
    expect<unknown>(material3D.schema.parse(file)).toEqual(file)
    const component = { material: 'brick', shading }
    expect(effectComponents3D.material3D.parse(component)).toEqual(component)
  }
  expect<unknown>(material3D.schema.parse(brick)).toEqual(brick)
  expect(material3D.schema.safeParse({ ...brick, shading: 'dark' }).success).toBe(false)
  expect(effectComponents3D.material3D.safeParse({ material: 'brick', shading: 'dark' }).success).toBe(false)
})

test('S30 the draw and scene component win over the file and a pooled draw forgets the last mode', async () => {
  using own = createSimulationHost()
  const renderer = fixtureRenderer(own)
  const drawing = drawing3D(renderer, batchStore3D())
  await drawing.load({
    manifest: {
      ...manifest,
      assets: [{ id: 'wall', kind: 'model3D', path: 'wall.glb' }],
      content: [{ kind: 'material3D', id: 'brick', path: 'brick.json' }],
    },
    read: async (path) =>
      path.endsWith('json')
        ? new Blob([JSON.stringify({ ...brick, shading: 'raw' })])
        : new Blob([new Uint8Array(statue())]),
  })
  const scene = resolveScene3D(
    scene3D({
      format: 2,
      kind: 'scene3D',
      id: 'hall',
      objects: [{ id: 'panel', model: 'wall', components: { material3D: { material: 'brick', shading: 'unlit' } } }],
    }),
  )
  drawing.begin()
  drawBox3D(renderer, { position3D, material: 'brick' })
  drawBox3D(renderer, { position3D, material: 'brick', shading: 'lit' })
  drawScene3D(renderer, scene)
  const list = drawing.list(projection, () => {})
  expect(list.raw?.length).toBe(1)
  expect(list.solid.draws.map((draw) => draw.shading)).toEqual(['lit', 'unlit', 'unlit'])
  drawing.begin()
  drawBox3D(renderer, { position3D })
  const next = drawing.list(projection, () => {})
  expect(next.raw).toBeUndefined()
  expect(next.solid.draws[0]?.shading ?? 'lit').toBe('lit')
})

test('S30 warms only the shading variants named by the game', async () => {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const sprites: import('@automataframework/core').QuadOptions[] = []
  async function list(...named: Shading[]) {
    let entries: PipelineManifest['entries'] = []
    const owner = {
      gpu: { api: 'webgpu' },
      programs: {
        add() {},
        async warmPipelines(pipelines: PipelineManifest) {
          entries = pipelines.entries
        },
      },
    } as unknown as RenderOwner
    await warmLooks(owner, renderer, [...modern, ...vintage], [], new Set(named), sprites)
    return entries
  }
  const baseline = await list()
  const ids = recorded.entries.map((entry) => entry.id)
  expect(baseline.length).toBeGreaterThan(0)
  for (const entry of baseline) expect(ids).toContain(entry.id)
  expect(await list('lit')).toEqual(baseline)
  const unlit = (await list('unlit')).filter((entry) => entry.choice?.features?.includes('UNLIT'))
  expect(new Set(unlit.map((entry) => entry.source))).toEqual(
    new Set(['plain mesh', 'plain splat', 'vintage mesh', 'vintage splat', 'modern mesh', 'modern splat']),
  )
  const raw = (await list('raw')).filter((entry) => entry.choice?.features?.includes('RAW'))
  expect(new Set(raw.map((entry) => entry.source))).toEqual(new Set(['plain mesh', 'plain splat']))
  for (const entry of raw) expect(entry.state?.depth).toEqual({ test: false, write: false })
  sprites.push(
    { shading: 'lit', castsShadow: true },
    { shading: 'raw' },
    { shading: 'unlit', filter: 'linear', cutout: 0 },
  )
  const programs = (await list()).filter((entry) => entry.source.endsWith(' sprite'))
  expect(new Set(programs.map((entry) => entry.source))).toEqual(
    new Set(['plain sprite', 'vintage sprite', 'modern sprite']),
  )
  expect(programs.every((entry) => entry.geometry === 'sprite2D')).toBe(true)
  for (const entry of programs) {
    const features = entry.choice?.features ?? []
    if (features.includes('LINEAR')) {
      const plain = entry.source === 'plain sprite'
      const colour = features.includes('HDR') ? 'rgba16float' : 'rgba8unorm'
      expect(entry.targets).toEqual(plain ? [colour] : [colour, 'depth24plus'])
      expect(entry.state?.depth).toEqual({ test: !plain, write: false })
    }
    if (features.includes('DEPTH_ONLY')) expect(features).toEqual(['DEPTH_ONLY'])
  }
})

test('K-59 preserves the 22 preset files and every A-24d program hash', () => {
  const folder = 'packages/3d/presets/materials/'
  const names = readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .toSorted()
  expect(names).toHaveLength(22)
  const files = createHash('sha256')
  for (const name of names) files.update(readFileSync(folder + name, 'utf8').replaceAll('\r\n', '\n'))
  expect(files.digest('hex')).toBe('d0f997dafead747a892bf1b8c6bffe2c321409ca8c05319a8ddf31d3cd23ba63')
  const records = JSON.parse(readFileSync('tests/characterization/shaders-a-24d.snap', 'utf8')) as string[]
  const inherited = records.filter(
    (row) => !/ \| palette snap \|| \| quad owners \||ORTHOGRAPHIC| \| quadCard \| .*?(HAZE|DEPTH) \|/.test(row),
  )
  expect(inherited).toHaveLength(513)
  expect(createHash('sha256').update(inherited.join('\n')).digest('hex')).toBe(
    '724a4f5c32f0a6c23fd8644a927495d3e56915040d9a81161f06683e5c98a594',
  )
  const previous = inherited.filter((row) => !/ \| (plain|vintage|modern) sprite \| /.test(row))
  expect(previous).toHaveLength(401)
  expect(createHash('sha256').update(previous.join('\n')).digest('hex')).toBe(
    '767748fc76fde5082b8dda29f0b19dfcb748c922308b5a2be03b60097a95e277',
  )
  const added = previous.filter((row) => row.includes(' | quadCard | CUTOUT |'))
  expect(added).toHaveLength(4)
  const old = previous
    .filter((row) => !added.includes(row) && !/UNLIT|RAW|INSTANCES/.test(row))
    .map((row) => row.replace(' | quadCard | ', ' | sprite card 2D | '))
  expect(old).toHaveLength(245)
  expect(createHash('sha256').update(old.join('\n')).digest('hex')).toBe(
    '4c12e4de7452d26ec49b7f46a69991936486f51e51d7f707a183ce165860d2a3',
  )
})
