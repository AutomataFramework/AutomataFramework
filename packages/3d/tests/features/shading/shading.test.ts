import { historicalKey } from '../../lib/shader-history.ts'
import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { surfaceMaterials } from '../../../src/built-scene/material.ts'
import { createSimulationHost, type PipelineManifest, type Shading } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { warmLooks } from '../../../src/stage/pipelines/warm.ts'
import { sources as modern } from '../../../src/look-engine/physical/nodes.ts'
import { sources as vintage } from '../../../src/look-engine/retro/nodes.ts'
import recorded from '../../../src/stage/pipelines/looks.generated.json' with { type: 'json' }
import { material, drawBox, drawScene } from '../../../src/index.ts'
import { compose, resolveScene, scene3D } from '../../../src/scene.ts'
import { effectComponents } from '../../../src/effects/lighting.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { statue } from '../splat-surface/statue.ts'
import brick from '../../../presets/materials/brick.json' with { type: 'json' }

const modes: Shading[] = ['lit', 'unlit', 'raw']
const position3D = { x: 0, y: 0, z: 0 }
const projection = compose(position3D)

test('S30 materials and scene overrides round-trip without adding a mode to old files', () => {
  expect(effectComponents.material3D.shape.shading.meta()?.['x-automata']).toEqual({ label: 'Shading' })
  const defaults = { grow: 0, faces: 'front', projection: 'uv', tiling: 'plain' }
  for (const shading of modes) {
    const file = { ...brick, shading }
    expect<unknown>(material.schema.parse(file)).toEqual({ ...file, ...defaults })
    const component = { material: 'brick', shading }
    expect(effectComponents.material3D.parse(component)).toEqual(component)
  }
  expect<unknown>(material.schema.parse(brick)).toEqual({ ...brick, ...defaults })
  expect(material.schema.safeParse({ ...brick, shading: 'dark' }).success).toBe(false)
  expect(effectComponents.material3D.safeParse({ material: 'brick', shading: 'dark' }).success).toBe(false)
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
        ? new Blob([JSON.stringify({ ...brick, maps: {}, shading: 'raw' })])
        : new Blob([new Uint8Array(statue())]),
  })
  const scene = resolveScene(
    scene3D({
      format: 2,
      kind: 'scene3D',
      id: 'hall',
      objects: [{ id: 'panel', model: 'wall', components: { material3D: { material: 'brick', shading: 'unlit' } } }],
    }),
  )
  drawing.begin()
  drawBox(renderer, { position3D, material: 'brick' })
  drawBox(renderer, { position3D, material: 'brick', shading: 'lit' })
  drawScene(renderer, scene)
  const list = drawing.list(projection, () => {})
  expect(list.raw?.length).toBe(1)
  expect(list.solid.draws.map((draw) => draw.shading)).toEqual(['lit', 'unlit', 'unlit'])
  drawing.begin()
  drawBox(renderer, { position3D })
  const next = drawing.list(projection, () => {})
  expect(next.raw).toBeUndefined()
  expect(next.solid.draws[0]?.shading ?? 'lit').toBe('lit')
})

const variant = (entry: PipelineManifest['entries'][number]) =>
  [
    entry.source,
    ...(entry.choice?.features?.filter((feature) => feature === 'RETRO' || feature === 'PHYSICAL') ?? []),
  ].join(' ')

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
  expect(new Set(unlit.map(variant))).toEqual(
    new Set([
      'plain mesh',
      'plain splat',
      'forward mesh RETRO',
      'forward splat RETRO',
      'forward mesh PHYSICAL',
      'forward splat PHYSICAL',
    ]),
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
  expect(new Set(programs.map(variant))).toEqual(
    new Set(['plain sprite', 'forward sprite RETRO', 'forward sprite PHYSICAL']),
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
    if (features.includes('DEPTH_ONLY'))
      expect(features).toEqual(
        entry.source === 'plain sprite'
          ? ['DEPTH_ONLY']
          : ['DEPTH_ONLY', features.includes('RETRO') ? 'RETRO' : 'PHYSICAL'],
      )
  }
})

test('K-59 preserves the 22 preset files and every retained A-24d program hash', () => {
  const folder = 'packages/3d/presets/materials/'
  const names = Object.keys(surfaceMaterials)
    .map((name) => name + '.json')
    .toSorted()
  expect(names).toHaveLength(22)
  const files = createHash('sha256')
  for (const name of names) files.update(readFileSync(folder + name, 'utf8').replaceAll('\r\n', '\n'))
  expect(files.digest('hex')).toBe('8b6808dfe8f6d620c44d7c39e40acdb1c0c46bcc522a236c19ae9f8486c6877a')
  const records = JSON.parse(readFileSync('tests/characterization/shaders-a-24d.snap', 'utf8')) as string[]
  expect(records).toHaveLength(880)
  const inherited = records.filter(
    (row) => !/ \| palette snap \|| \| quad owners \||ORTHOGRAPHIC| \| quadCard \| .*?(HAZE|DEPTH) \|/.test(row),
  )
  // M4A.0c retires two display variants on each backend in all three generations.
  expect(inherited.filter((row) => row.includes(' | vintage screen | '))).toHaveLength(4)
  expect(inherited).toHaveLength(509)
  expect(createHash('sha256').update(inherited.map(historicalKey).join('\n')).digest('hex')).toBe(
    'b1b7666836531a31486803ea47a4c10005ac38ad7ae9d4c3210544abf4366197',
  )
  const previous = inherited.filter((row) => !/ \| (plain|forward) sprite \| /.test(row))
  expect(previous).toHaveLength(397)
  expect(createHash('sha256').update(previous.map(historicalKey).join('\n')).digest('hex')).toBe(
    '5a3aafa06931973c9641e25d4fa94bff9c45d5004922783a5faff2c7f2d041e9',
  )
  const added = previous.filter((row) => row.includes(' | quadCard | CUTOUT |'))
  expect(added).toHaveLength(4)
  const old = previous
    .filter((row) => !added.includes(row) && !/UNLIT|RAW|INSTANCES/.test(row))
    .map((row) => row.replace(' | quadCard | ', ' | sprite card 2D | '))
  expect(old).toHaveLength(241)
  expect(createHash('sha256').update(old.map(historicalKey).join('\n')).digest('hex')).toBe(
    '351a4a8c96c03321aac7229ae9448fbb4e21b2c95ab89eea48da960977c84c83',
  )
})
