import { expect, test } from 'bun:test'
import { createSimulationHost, type Renderer } from '@automataframework/core'
import { Scene, RenderTarget, Texture, DepthTexture } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import { drawBox, drawPlane, material, type DrawList } from '../../../src/index.ts'
import { compose, qualityPresets } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { queue, queueFigure3D } from '../../../src/draw/commands.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { spriteBatch } from '../../../src/sprites/batch.ts'
import { materialBinding } from '../../../src/material-draw/bind.ts'
import { filmLength } from '../../../src/shaders/shared/layout.ts'
import { orderedCards } from '../../../src/render-graph/order/pass.ts'
import { orderedNodes } from '../../../src/render-graph/order/order.ts'
import { renderLines } from '../../../src/appearance/lines.ts'
import { retroStages } from '../../../src/look-engine/retro/nodes.ts'
import { retroDefaults } from '../../../src/look-engine/grid/settings.ts'
import type { NodeContext, RenderNode, ScenePass } from '../../../src/render-graph/types.ts'
import { lateCards, lateLayers } from '../../../src/render-graph/late.ts'
import { filmCards } from '../../../src/render-graph/cards/film.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { frame } from './frame.ts'
import brick from '../../../presets/materials/brick.json' with { type: 'json' }

const origin = { x: 0, y: 0, z: 0 }
const file = { ...brick, maps: {}, afterFinish: true }
const projection = compose(origin)
async function setup(renderer: Renderer) {
  const drawing = drawing3D(renderer, batchStore3D())
  await drawing.load({
    manifest: { ...manifest, content: [{ kind: 'material3D', id: 'brick', path: 'brick.json' }] },
    read: async () => new Blob([JSON.stringify(file)]),
  })
  drawing.begin()
  return drawing
}
test('afterFinish is opt-in and excludes even opaque materials from both solid bindings', () => {
  expect<unknown>(material.schema.parse(brick)).toEqual({
    ...brick,
    grow: 0,
    faces: 'front',
    projection: 'uv',
    tiling: 'plain',
  })
  expect(material.schema.safeParse({ ...file, afterFinish: 1 }).success).toBe(false)
  const parsed = material.schema.parse(file)
  for (const physical of [false, true]) {
    expect(materialBinding(parsed, physical).solid).toBe(false)
    expect(materialBinding({ ...parsed, afterFinish: false }, physical).solid).toBe(true)
  }
})

test('late meshes stay out of solids, fades, raw draws and instancing across pooled frames', async () => {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const drawing = await setup(renderer)
  const card = { position3D: origin, material: 'brick' }
  drawBox(renderer, { ...card, shading: 'unlit' })
  drawBox(renderer, { ...card, shading: 'unlit' })
  drawPlane(renderer, { ...card, shading: 'raw', fade: 0.25 })
  drawPlane(renderer, { ...card, fade: 0 })
  const list = drawing.list(projection, () => {})
  expect(list.solid.draws).toHaveLength(0)
  expect(list.faded).toHaveLength(0)
  expect(list.raw).toBeUndefined()
  expect(list.late?.flatMap((group) => group.draws.map((batch) => batch.opacity))).toEqual([1, 1, 0.25])
  drawing.begin()
  drawBox(renderer, { position3D: origin })
  const next = drawing.list(projection, () => {})
  expect(next.late).toBeUndefined()
  expect(next.solid.draws).toHaveLength(1)
})

test('two heads swap at each distance crossing and keep their own card order through a full turn', async () => {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const drawing = await setup(renderer)
  const picture = 'hair'
  const image = { width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 127]) }
  for (const order of [2, 1])
    for (const owner of [1, 2]) {
      const position3D = { x: order === 2 ? 3 : -3, y: 0, z: owner }
      const sprite = { owner, order, position3D, material: 'brick', castsShadow: true }
      const card = { image, picture, position3D, rotation: 0, size: [1, 1] as const, options: sprite }
      queue(renderer, { picture, card, sprite }, sprite)
    }
  for (const owner of [1, 2]) {
    queueFigure3D(
      renderer,
      {
        root: { ...origin, x: owner === 1 ? -1 : 1 },
        parts: [],
        data: { figure: 'head', joints: new Float32Array(12), layerMask: 1 },
      },
      { position3D: origin, owner },
    )
  }
  const list = drawing.list(projection, () => {})
  expect(list.solid.draws).toHaveLength(0)
  expect(list.faded).toHaveLength(0)
  for (const group of list.late!) {
    const sprite = spriteBatch.get(group.draws[0]!)!
    expect(sprite.blend).toBe(true)
    expect(sprite.castsShadow).toBe(false)
    expect(sprite.items[0]!.sprite.cutout).toBe(0)
  }
  for (let degree = 0; degree < 360; degree++) {
    const angle = ((degree + 0.5) * Math.PI) / 180
    const eye = { x: 4 * Math.cos(angle), y: 1, z: 4 * Math.sin(angle) }
    const actual = orderedCards(list.late!, eye).map((batch) => {
      const { owner, sprite } = spriteBatch.get(batch)!.items[0]!
      return [owner, sprite.order]
    })
    expect(actual).toEqual(
      eye.x > 0
        ? [
            [1, 1],
            [1, 2],
            [2, 1],
            [2, 2],
          ]
        : [
            [2, 1],
            [2, 2],
            [1, 1],
            [1, 2],
          ],
    )
  }
})

test('layers precede owner distance, anonymous cards sort by distance and exact ties keep submission order', async () => {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const drawing = await setup(renderer)
  drawing.drawing.sortingLayers = ['back', 'front']
  for (const [z, order, sortingLayer] of [
    [9, -5, 'front'],
    [1, 0, 'back'],
    [5, 2, 'back'],
    [-5, 1, 'back'],
  ] as const)
    drawPlane(renderer, { position3D: { ...origin, z }, order, sortingLayer, material: 'brick' })
  const { late } = drawing.list(projection, () => {})
  const [front, near, far, tied] = late!
  expect(orderedCards(late!, origin)).toEqual([far, tied, near, front].flatMap((group) => group!.draws))
})

test('the finished picture has one ordered late writer before screen filters', () => {
  for (const [after, colour] of [
    ['finish', 'finished'],
    ['composite', 'screen'],
    ['forward', 'colour'],
  ] as const) {
    const pass = lateCards(after, colour)
    const filter = { name: 'filter', reads: [colour], writes: ['filtered'] }
    const source = { name: after, reads: [], writes: ['depth', colour] }
    expect(orderedNodes([filter, pass, source]).map((node) => node.name)).toEqual([after, 'late-cards', 'filter'])
  }
})

test('an extension writing after present follows the cards and still precedes screen filters', () => {
  const present = { name: 'present', reads: [], writes: ['depth', 'screen'] }
  const cards = lateCards('present', 'screen')
  const sky = { name: 'sky', after: ['present'], reads: [], writes: ['screen'] }
  const filter = { name: 'filter', reads: ['screen'], writes: ['filtered'] }
  expect(orderedNodes([filter, sky, cards, present])).toEqual([present, cards, sky, filter])
  const before = { ...sky, before: ['late-cards'] }
  expect(orderedNodes([filter, before, cards, present])).toEqual([present, before, cards, filter])
  expect(() => orderedNodes([present, cards, sky, { ...sky, name: 'second' }])).toThrow('both write')
})

function lateCard(): NonNullable<DrawList['late']>[number] {
  return {
    root: origin,
    order: 0,
    layer: 0,
    owner: 1,
    draws: [{ geometry: { vertices: new Float32Array(33) }, uniforms: new Float32Array(40) }],
  }
}

test('Vintage late cards follow the active lineDistance viewport as the camera moves', () => {
  const gridLines = 360
  const passes = { ...qualityPresets.medium, lineDistance: { near: 2, far: 10, farScale: 0.5 } }
  const globals = new Map<string, unknown>()
  const owner = {
    globalUniforms: { declare() {}, set: globals.set.bind(globals) },
    targets: { width: 640, height: 360, add() {}, get() {} },
    renderer: { domElement: { width: 1280, height: 720 } },
    gpu: { limits: { maxTextureSize: 4096 } },
    texture: () => ({ write() {}, destroy() {} }),
    programs: { program: () => ({ inputs: [], material: { id: 1 } }) },
  } as unknown as RenderOwner
  const nodes = retroStages(owner, { ...retroDefaults, edges: true }, null, passes, true, gridLines)
  const late = nodes.find((node) => node.name === 'late-cards')!
  let pass: ScenePass | undefined
  late.build({
    owner,
    scene(value: ScenePass) {
      pass = value
      return {}
    },
  } as NodeContext)
  try {
    for (const distance of [10, 2]) {
      const lines = renderLines({ gridLines }, passes, distance, 720, { lines: 0, milliseconds: 0 }, 0)
      const view = frame((lines * 16) / 9, lines)
      const camera = { ...view.camera, position3D: { ...origin, z: distance } }
      const current = { ...view, camera, lines, draws: { ...view.draws, late: [lateCard()] } }
      expect(late.when?.(current)).toBe(true)
      for (const node of nodes) node.update?.(current)
      expect(pass?.colour).toBe('finished')
      expect(pass?.viewport).toEqual([0, 0, current.width, current.height])
    }
  } finally {
    for (const node of nodes) node.destroy?.()
  }
})

function cardGraph(cards: (scene: Scene) => RenderNode) {
  const pictures = new Map<string, Texture>()
  const scene = new Scene()
  const display = new RenderTarget(64, 64)
  const native = new RenderTarget(32, 32)
  native.depthTexture = new DepthTexture(32, 32)
  const clears: boolean[][] = []
  const renders: unknown[] = []
  let displayTargets = 0
  let bound: RenderTarget | null = null
  const owner = {
    globalUniforms: { node: () => undefined },
    gpu: { api: 'webgl2', features: new Set() },
    targets: {
      stencil() {},
      add(name: string) {
        pictures.set(name, new Texture())
      },
      get(name: string) {
        return { name, texture: pictures.get(name) ?? new Texture() }
      },
    },
    target(colours: { name: string }[], depth?: { name: string }) {
      if (colours[0]!.name === 'colour') return native
      if (colours[0]!.name === 'late-colour') {
        expect(depth?.name).toBe('depth')
        return native
      }
      expect(depth).toBeUndefined()
      displayTargets++
      return display
    },
    renderer: {
      info: { frame: 1, render: { drawCalls: 0, triangles: 0 } },
      getRenderTarget: () => bound,
      setRenderTarget: (value: RenderTarget | null) => {
        bound = value
      },
      autoClear: true,
      getClearColor() {},
      getClearAlpha: () => 1,
      setClearColor() {},
      clear(...values: boolean[]) {
        clears.push(values)
      },
      render(object: unknown) {
        renders.push([object === scene, bound === native])
      },
    },
  } as unknown as RenderOwner
  const graph = createRenderGraph3D(
    owner,
    [
      {
        name: 'finish',
        reads: [],
        writes: ['depth'],
        build: (context) => context.scene({ name: 'finish', scene: new Scene() }),
      },
      cards(scene),
    ],
    () => 0,
  )
  return { graph, pictures, clears, renders, displayTargets: () => displayTargets, bound: () => bound }
}

test('a weather emitter draws without activating an empty light volume layer', () => {
  const { graph, renders } = cardGraph((scene) => {
    scene.add(new Scene())
    const cards = lateCards('finish', 'late-colour', scene)
    lateLayers.set(cards, {
      active: () => false,
      draw() {
        throw Error('No light volume submitted')
      },
      destroy() {},
    })
    return cards
  })
  try {
    graph.run(frame(32, 32))
    expect(renders.at(-1)).toEqual([true, true])
    expect(graph.trace().at(-1)?.passes).toBe(1)
  } finally {
    graph.destroy()
  }
})

test('a custom card layer is released once whether or not it ever draws', () => {
  for (const active of [false, true]) {
    const events: string[] = []
    const { graph } = cardGraph((scene) =>
      lateCards('finish', 'screen', scene, () => {
        events.push('allocate')
        return {
          draw() {
            events.push('draw')
            return 1
          },
          destroy() {
            events.push('destroy')
          },
        }
      }),
    )
    const view = frame(32, 32)
    try {
      graph.run(active ? { ...view, draws: { ...view.draws, late: [lateCard()] } } : view)
    } finally {
      graph.destroy()
      graph.destroy()
    }
    expect(events).toEqual(active ? ['allocate', 'draw', 'destroy'] : ['allocate', 'destroy'])
  }
})

test('Modern skips empty frames and clears only the card colour while sharing native depth below a scaled display', () => {
  const { graph, pictures, clears, renders, displayTargets, bound } = cardGraph((scene) =>
    filmCards('finish', scene, qualityPresets.medium, new Float32Array(filmLength * 4), true, false),
  )
  const view = frame(32, 32)
  try {
    graph.run(view)
    expect(graph.trace().at(-1)).toMatchObject({ skipped: true, reason: 'no late draw', passes: 0 })
    expect(pictures.size).toBe(0)
    expect(displayTargets()).toBe(0)
    renders.length = 0
    graph.run({ ...view, draws: { ...view.draws, late: [lateCard()] } })
    expect(graph.trace().at(-1)).toMatchObject({ skipped: false, passes: 2 + 2 * qualityPresets.medium.bloom })
    expect(displayTargets()).toBeGreaterThan(0)
    expect(clears).toEqual([[true, false, false]])
    expect(renders[1]).toEqual([true, true])
    expect(renders.at(-1)).toEqual([false, false])
    expect(bound()).toBeNull()
    graph.run(view)
    expect(graph.trace().at(-1)).toMatchObject({ skipped: true, reason: 'no late draw' })
    expect(clears).toHaveLength(1)
  } finally {
    graph.destroy()
  }
})
