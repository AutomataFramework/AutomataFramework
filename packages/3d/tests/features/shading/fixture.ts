import { createSimulationHost, type Shading, type QualityLevel } from '@automataframework/core'
import { unpackOwner, unpackDepth, type RenderOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawBox3D, drawFigure3D } from '../../../src/index.ts'
import { compose3D, registerFigure3D, qualityPresets3D } from '../../../src/scene.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { modernLook3D } from '../../../src/modern.ts'
import { physicalNodes } from '../../../src/modern/look/nodes.ts'
import { referenceEV3D } from '../../../src/modern/post/meter.ts'
import { vintageNodes } from '../../../src/vintage/look/nodes.ts'
import { vintageDefaults3D } from '../../../src/vintage/settings/settings.ts'
import { plainNodes } from '../../../src/render-graph/plain.ts'
import { createRenderGraph3D } from '../../../src/render-graph/graph.ts'
import { manifest } from '../../lib/blockout/game.ts'
import brick from '../../../presets/materials/brick.json' with { type: 'json' }
import { fixtureRenderer } from '../../lib/renderer.ts'
import { cloud, mesh, rig, origin } from '../figure-live/parts.ts'
import { frame } from '../render-graph/frame.ts'

const size = 96
const projection = compose3D(origin)
const colour = '#ad2e5b'
const pigment = new Uint8Array([173, 46, 91, 255])
const fog = { colour: [0.23, 0.12, 0.4] as const, density: 0.15, height: 0, falloff: 0 }
const scale3D = { x: 0.36, y: 0.36, z: 0.1 }
type Look = 'plain' | 'vintage' | QualityLevel

function scene(owner: RenderOwner, look: Look) {
  const { targets, renderer } = owner
  targets.destroy()
  const width = look === 'vintage' ? 360 : size
  targets.resize(width, width)
  renderer.setSize(size, size, false)
  const { atmosphere, splatLod } = vintageDefaults3D
  const direction = { x: 1, y: 0, z: -1 }
  const sun = { direction3D: direction, sunKey: 'day', colour: [1, 1, 1] as const, strength: 1 }
  const settings = { ...vintageDefaults3D, sun, bloom: false, atmosphere: { ...atmosphere, fog } }
  const nodes =
    look === 'plain'
      ? plainNodes(owner, null)
      : look === 'vintage'
        ? vintageNodes(owner, settings, null)
        : physicalNodes(
            owner,
            modernLook3D().fit(owner.gpu, qualityPresets3D[look]).passes,
            {
              splatLod,
              sun: { direction, lux: 100000 },
              film: { fog, manualEV100: referenceEV3D, jitter: false, grade: { sharpness: 0 } },
            },
            null,
          )
  const graph = createRenderGraph3D(owner, nodes)
  const view = frame(width, width)
  return { graph, view, width }
}
const sample = (width: number) =>
  [-0.6, 0, 0.6].map((x) => Math.floor(width / 2) * width + Math.floor(((1 + x) * width) / 2))
async function exercise(owner: RenderOwner, look: Look) {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const backend = batchStore3D()
  const drawing = drawing3D(renderer, backend)
  const live = liveFigures3D(host, backend, draws(host))
  registerFigure3D(
    host,
    'skin',
    {
      ...mesh,
      positions: new Float32Array([-0.25, -0.2, 0, 0.25, -0.2, 0, 0, 0.3, 0]),
      texture: { width: 1, height: 1, bytes: pigment },
    },
    rig,
  )
  registerFigure3D(
    host,
    'cloud',
    {
      ...cloud,
      positions: new Float32Array(3),
      colors: pigment,
      opacity: new Float32Array([1]),
      scales: new Float32Array([0.07, 0.07, 0.01]),
    },
    rig,
  )
  const { graph, view, width } = scene(owner, look)
  const { targets, programs } = owner
  function objects(shading?: Shading, z = 0.4) {
    const options = shading ? { material: 'paint', shading } : {}
    drawBox3D(renderer, { ...options, owner: 11, position3D: { x: -0.6, y: 0, z }, scale3D, color: colour })
    for (const [index, name] of ['skin', 'cloud'].entries()) {
      const matrices = [...compose3D({ x: index * 0.6, y: 0, z })]
      drawFigure3D(renderer, name, { matrices }, { ...options, owner: 12 + index })
    }
  }
  async function render() {
    await new Promise(requestAnimationFrame)
    targets.forget()
    graph.run({ ...view, draws: drawing.list(projection, () => {}) })
    const bytes = await owner.read(targets.get('screen'))
    const ids = unpackOwner(await owner.read(targets.get('owner')))
    const depths = unpackDepth(await owner.read(targets.get('depth')))
    return {
      pixels: sample(size).map((i) => Array.from(bytes.slice(4 * i, 4 * i + 3))),
      owners: sample(width).map((i) => ids[i]),
      depth: sample(width).map((i) => depths[i]),
    }
  }
  async function row(shading?: Shading) {
    drawing.begin()
    objects(shading)
    return render()
  }
  const before = await row()
  await drawing.load({
    manifest: { ...manifest, content: [{ kind: 'material3D', id: 'paint', path: 'paint.json' }] },
    read: async () =>
      new Blob([JSON.stringify({ ...brick, id: 'paint', colour: '#ffffff', linearColour: [1, 1, 1], shading: 'raw' })]),
  })
  const lit = await row('lit')
  const extra = programs.seen().filter((entry) => /UNLIT|RAW|INSTANCES/.test(entry.id)).length
  const unlit = await row('unlit')
  async function cover(z?: number) {
    drawing.begin()
    drawBox3D(renderer, {
      position3D: { x: 0, y: 0, z: 0.55 },
      scale3D: { x: 2, y: 1, z: 0.1 },
      owner: 57,
      color: '#3060ad',
    })
    if (z) objects('raw', z)
    return render()
  }
  const world = await cover()
  const behind = await cover(0.8)
  const front = await cover(0.2)
  async function shadow(receiver: Shading, caster: Shading) {
    drawing.begin()
    drawBox3D(renderer, {
      position3D: { x: 0, y: 0, z: 0.75 },
      scale3D: { x: 1.7, y: 1.7, z: 0.1 },
      owner: 42,
      color: '#705045',
      shading: receiver,
    })
    drawBox3D(renderer, { position3D: { x: 0.45, y: 0, z: 0.25 }, scale3D, owner: 43, shading: caster })
    return (await render()).pixels[1]!
  }
  const shadowed = await shadow('lit', 'unlit')
  const clear = await shadow('lit', 'raw')
  const shaded = await shadow('unlit', 'lit')
  const open = await shadow('unlit', 'raw')
  const counts = []
  for (const shading of ['lit', 'unlit', 'raw'] as const) {
    drawing.begin()
    for (let i = 0; i < 100; i++)
      drawBox3D(renderer, {
        material: 'paint',
        ...(shading !== 'raw' && { shading }),
        owner: 500 + i,
        color: colour,
        scale3D: { x: 0.18, y: 0.18, z: 0.1 },
        position3D: { x: (i % 10) * 0.2 - 0.9, y: Math.floor(i / 10) * 0.2 - 0.9, z: 0.4 },
      })
    // oxlint-disable-next-line no-await-in-loop -- each frame reuses the stage targets
    await render()
    // oxlint-disable-next-line no-await-in-loop -- read this batch before replacing it
    const ids = unpackOwner(await owner.read(targets.get('owner')))
    const pass = graph.trace().find((line) => line.node === (shading === 'raw' ? 'raw' : 'forward'))!
    counts.push({ draws: pass.draws, owners: new Set(ids.filter((id) => id > 0)).size })
  }
  graph.destroy()
  live.close()
  return { look, before, lit, extra, unlit, world, behind, front, counts, shadowed, clear, shaded, open }
}
export async function modes(api: Api) {
  const results = []
  for (const look of ['plain', 'vintage', 'low', 'medium', 'high', 'ultra'] as const) {
    // oxlint-disable-next-line no-await-in-loop -- release the previous device and all render targets first
    results.push(await withOwner(api, (owner) => exercise(owner, look)))
  }
  return results
}
