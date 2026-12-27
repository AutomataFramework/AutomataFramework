import { createSimulationHost } from '@automataframework/core'
import { unpackOwner, type RenderOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawBox, drawFigure } from '../../../src/index.ts'
import { compose, registerFigure, qualityPresets } from '../../../src/scene.ts'
import { calibrationSphere, calibrationBox, referenceEV } from '../../../src/modern.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { physicalNodes } from '../../../src/modern/look/nodes.ts'
import { vintageNodes } from '../../../src/vintage/look/nodes.ts'
import { vintageDefaults } from '../../../src/vintage/settings/settings.ts'
import { plainNodes } from '../../../src/render-graph/passes/plain.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { cloud, origin, pose, rig } from '../figure-live/parts.ts'
import { frame } from '../render-graph/frame.ts'
import { drawGraphScreen } from '../render-graph/reference.ts'
import { bloomDown } from '../../../src/shaders/modern/meter/bloom.ts'
import { retroScreen, vintageScreen } from '../../../src/shaders/vintage/screen/screen.ts'
import { picture } from './modern-fixture.ts'

const size = 96
const subject = 513
type Look = 'plain' | 'automata' | 'vintage' | 'modern'
function nodes(owner: RenderOwner, look: Look, edges: boolean, outlineSeams: boolean) {
  const passes = { ...qualityPresets.low, outlineSeams, antiAliasing: 'off' as const }
  if (look === 'vintage') return vintageNodes(owner, { ...vintageDefaults, edges, bloom: false }, null, passes, true)
  if (look === 'modern')
    return physicalNodes(
      owner,
      passes,
      {
        splatLod: vintageDefaults.splatLod,
        film: { manualEV100: referenceEV, jitter: false },
      },
      null,
      false,
      undefined,
      true,
      edges,
    )
  return plainNodes(owner, null, look === 'automata', edges, outlineSeams)
}

function shape(name: string) {
  const { positions, normals } =
    name === 'sphere'
      ? calibrationSphere(origin, 0.68, 'stone', subject)
      : calibrationBox(origin, 0.87, 'stone', subject)
  const count = positions.length / 3
  if (name === 'cube') {
    for (const values of [positions, normals]) {
      for (let index = 0; index < values.length; index += 3) {
        const x = values[index]!,
          y = values[index + 1]!,
          z = values[index + 2]!
        values.set([(x - z) / Math.sqrt(2), (2 * y - x - z) / Math.sqrt(6), (x + y + z) / Math.sqrt(3)], index)
      }
    }
  }
  return {
    kind: 'mesh' as const,
    positions,
    normals,
    joints: new Uint16Array(count * 4),
    weights: Float32Array.from({ length: count * 4 }, (_, i) => Number(i % 4 === 0)),
    ...(name === 'regions' && { regions: Uint8Array.from({ length: count }, (_, i) => (i % 6 < 3 ? 7 : 203)) }),
  }
}

async function inspect(owner: RenderOwner, look: Look) {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const backend = batchStore3D()
  const drawing = drawing3D(renderer, backend)
  const live = liveFigures3D(host, backend, draws(host))
  const view = frame(size, size)
  const projection = compose({ x: 0, y: 0, z: 0.5 }, undefined, { x: 1, y: 1, z: -0.25 })
  const { targets } = owner
  owner.renderer.setSize(size, size, false)
  const names = ['sphere', 'cube', 'regions']
  for (const name of names) registerFigure(host, name, shape(name), rig)
  registerFigure(host, 'cloud', { ...cloud, positions: new Float32Array(3), regions: new Uint8Array([196]) }, rig)
  names.push('cloud')
  async function render(edges: boolean, seams: boolean) {
    targets.destroy()
    targets.resize(size, size)
    const steps = nodes(owner, look, edges, seams)
    const graph = createRenderGraph3D(owner, steps)
    const frames = []
    for (const name of names) {
      drawing.begin()
      drawBox(renderer, {
        owner: 1,
        position3D: { x: 0, y: 0, z: -1 },
        scale3D: { x: 3, y: 3, z: 0.1 },
        color: '#ffffff',
      })
      drawFigure(renderer, name, pose, { owner: subject })
      graph.run({ ...view, draws: drawing.list(projection, () => {}) })
      const output = steps.some((step) => step.name === 'finish')
        ? 'finished'
        : look === 'vintage'
          ? 'colour'
          : 'screen'
      // oxlint-disable-next-line no-await-in-loop -- read the current shape before the next draw
      const [pixels, labels] = await Promise.all([owner.read(targets.get(output)), owner.read(targets.get('owner'))])
      frames.push({ pixels, ids: unpackOwner(labels), labels })
    }
    graph.destroy()
    return frames
  }
  const off = await render(false, false)
  const on = await render(true, false)
  const seams = await render(true, true)
  const disabled = await render(false, true)
  live.close()
  const sphere = on[0]!
  let boundary = 0,
    wrong = 0
  for (const [i, id] of sphere.ids.entries()) {
    const expected = id === subject && [1, -1, size, -size].some((offset) => sphere.ids[i + offset] === 1)
    if (expected) boundary++
    const ink = [16, 15, 32].every((value, c) => sphere.pixels[i * 4 + c] === value)
    if (expected !== ink) wrong++
  }
  const changed = seams.map(({ pixels, ids }, index) =>
    Array.from(ids.keys()).filter(
      (i) => ids[i] === subject && [0, 1, 2].some((c) => pixels[4 * i + c] !== on[index]!.pixels[4 * i + c]),
    ),
  )
  const rays = [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6].map(
    (angle) =>
      changed[1]!.filter((i) => {
        const x = (i % size) + 0.5 - size / 2,
          y = size / 2 - Math.floor(i / size) - 0.5
        return x * Math.cos(angle) + y * Math.sin(angle) > 5 && Math.abs(x * Math.sin(angle) - y * Math.cos(angle)) < 2
      }).length,
  )
  return {
    boundary,
    wrong,
    rays,
    changes: changed.map((indices) => indices.length),
    regions: [...new Set(seams[2]!.labels.filter((_, i) => i % 4 === 2))].toSorted((a, b) => a - b),
    cloud: seams[3]!.labels.some((value, i) => i % 4 === 2 && value === 196 && seams[3]!.ids[(i - 2) / 4] === subject),
    identical: off.every(({ pixels }, index) => pixels.every((value, i) => disabled[index]!.pixels[i] === value)),
  }
}

export async function outlines(api: Api) {
  const results = []
  for (const look of ['plain', 'automata', 'vintage', 'modern'] as const) {
    // oxlint-disable-next-line no-await-in-loop -- release each device before moving to the next look
    results.push({ look, ...(await withOwner(api, (owner) => inspect(owner, look))) })
  }
  return results
}

export const bloom = (api: Api) =>
  withOwner(api, async (owner) => {
    const dimensions = { width: 64, height: 32 }
    const pixels = Array.from({ length: 64 * 32 }, (_, i) => {
      const x = i % 64,
        y = Math.floor(i / 64)
      if (y >= 10 && y < 22 && x % 32 >= 10 && x % 32 < 22) return x < 32 ? [255, 255, 255, 255] : [255, 150, 24, 255]
      return [0, 0, 0, 255]
    }).flat()
    const image = picture(owner, 'sunlit wall and lantern', pixels, false, dimensions)
    const owners = picture(
      owner,
      'owners',
      pixels.map(() => 255),
      false,
      dimensions,
    )
    const inputs = {
      picture: image,
      owners,
      settings: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 64, 32, 0, 0],
      film: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, -1, 0, 0, 0],
    }
    const sample = (bytes: Uint8Array, x: number) =>
      [x, x + 32].map((column) => bytes[(16 * dimensions.width + column) * 4])
    const all = { brightness: [0.58, 0.89], warmth: [-1, -1] }
    const warm = { brightness: [0.8, 0.8], warmth: [0.2, 0.2] }
    const halo = async (source: typeof vintageScreen) =>
      sample(await drawGraphScreen(owner, source, dimensions, { inputs }), 8)
    const bright = async (keys: typeof warm) =>
      sample(
        await drawGraphScreen(owner, bloomDown(keys), dimensions, {
          inputs: { image },
          choice: { features: ['PREFILTER'] },
        }),
        16,
      )
    return {
      retro: await halo(vintageScreen),
      all: await halo(retroScreen(all)),
      step: await bright(warm),
      physical: await bright(all),
    }
  })
