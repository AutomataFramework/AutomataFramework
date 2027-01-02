import {
  createSimulation,
  createSimulationHost,
  defineGame,
  drawFrame,
  engineFor,
  openRenderer,
  setMotion,
  type Renderer,
  createFeel,
  group,
} from '@automataframework/core'
import { paletteSnapFilter } from '@automataframework/core/render'
import {
  module3D,
  plainLook,
  render,
  addFigureDeformer,
  clear3D,
  camera,
  drawBox,
  setGlobalUniform,
} from '@automataframework/3d'
import sample from 'external-bridge'
import { sampleLook, sampleLines, monitor, shot, dent, mannequin, paint } from 'external-bridge/render'
import { burst, hit } from './marks.ts'
import { frame, difference } from './frames.ts'
import { panel } from './figure.ts'
import { replay } from './state.ts'
import coat from './materials/sample-coat.json' with { type: 'json' }
import outline from './materials/sample-outline.json' with { type: 'json' }

async function check(api: 'webgl2' | 'webgpu') {
  const { hashes } = await replay(true)
  const canvas = document.createElement('canvas')
  const screen = await monitor(canvas, api)
  const effect = dent()
  const lines = sampleLines()
  let mode: 'box' | 'monitor' | 'atlas' | 'figure' | 'empty' = 'box'
  let model: ReturnType<typeof mannequin> | undefined
  let flash = false
  const look = sampleLook()
  let board: ReturnType<typeof panel>
  const game = defineGame({
    modules: [
      sample,
      createFeel({ format: 1, id: 'sample', kind: 'feel', entries: [] }),
      module3D({
        looks: [look, plainLook()],
        filters: [lines, paletteSnapFilter],
        globalUniforms: { sampleGain: 'f32' },
        beforeDraw3D() {
          if (mode === 'monitor') screen.capture()
        },
      }),
    ],
    start: () => ({}),
    systems: {
      onPrepare: [
        group(
          'sample-burst',
          [
            (_, renderer) => {
              if (flash) burst(renderer, hit)
            },
          ],
          { before: ['*'] },
        ),
        (_, renderer) => draw(renderer),
      ],
    },
  })
  function draw(renderer: Renderer) {
    clear3D(renderer, '#101018')
    camera(renderer, shot(0))
    if (mode === 'atlas') return board.draw()
    if (mode === 'figure') model!.draw()
    if (mode === 'empty' || mode === 'figure') return
    if (mode === 'monitor') screen.draw(renderer)
    drawBox(renderer, {
      position3D: { x: mode === 'monitor' ? -0.8 : 0, y: 0, z: 0 },
      owner: 1,
      shading: 'unlit',
      color: '#00ff00',
    })
  }
  const engine = engineFor(game)
  addFigureDeformer(engine, effect.deformer)
  const { plan, content } = await engine.build({ content: null })
  const host = createSimulationHost()
  const renderer = await openRenderer(plan, {
    parent: document.body,
    canvas,
    host,
    manifest: {
      format: 1,
      id: 'sample',
      name: 'Sample',
      start: 'play',
      languages: ['en'],
      size: [128, 128],
      assets: [{ id: coat.maps.colour, kind: 'image', path: 'sample-atlas.png' }],
      content: [
        { id: 'sample-colours', kind: 'palette', path: 'sample-colours.json' },
        ...[coat, outline].map((file) => ({ id: file.id, kind: file.kind, path: file.id + '.json' })),
      ],
    },
    read: async (path) => {
      const material = [coat, outline].find((file) => path === file.id + '.json')
      return material ? new Blob([JSON.stringify(material)]) : (await fetch(path)).blob()
    },
  })
  const simulation = createSimulation(plan, content, { players: 1, seed: 23 })
  const stage = renderer.shared(render)
  let time = 0
  function capture() {
    drawFrame(simulation, renderer, (time += 16))
    return stage.readScreen3D()
  }
  function budget(materialPasses = 1) {
    const passes = structuredClone(stage.look().passes)
    for (const tier of [passes.medium, passes.high]) {
      Object.assign(tier, { views: 1, gpuParticles: 12, paletteTable: 64, materialPasses })
    }
    stage.setLook({ passes, gridLines: 0, filters: [] })
  }
  const trace = () =>
    stage
      .trace3D()
      .filter((row) => !row.skipped)
      .map(({ node, draws }) => ({ node, draws }))
  async function inspect() {
    stage.quality(2)
    budget()
    const names = stage.looks!.names()
    const base = await capture()
    const first = { ...frame(base), trace: trace(), names, lowered: stage.lowered(), api: stage.rendererName3D() }
    setGlobalUniform(renderer, 'sampleGain', 0.8)
    stage.setLook({ filters: [{ id: 'sample-lines', name: lines.name, settings: 1, on: true }] })
    const dark = await capture()
    setMotion(1, host)
    const safe = await capture()
    setMotion(0, host)
    const filter = { hash: frame(dark).hash, full: difference(base, dark), safe: difference(base, safe) }
    mode = 'atlas'
    board = panel(renderer, coat.id)
    budget(0)
    const atlas = frame(await capture())
    const before = trace()
    stage.setLook({
      filters: [{ id: 'sample-snap', name: paletteSnapFilter.name, settings: { palette: 'sample-colours' }, on: true }],
    })
    const snapped = frame(await capture())
    budget()
    const outlined = frame(await capture())
    const after = trace()
    board.release()
    mode = 'box'
    flash = true
    const sparks = frame(await capture())
    flash = false
    mode = 'monitor'
    stage.setLook('plain')
    budget()
    await capture()
    const view = { ...frame(await capture()), trace: trace(), look: stage.looks!.current() }
    screen.release()
    mode = 'empty'
    stage.setLook('sample')
    budget()
    await capture()
    const start = stage.gpuBytes3D()
    model = mannequin(renderer)
    mode = 'figure'
    const rest = await capture()
    model.pose()
    const posed = await capture()
    effect.press()
    const pressed = await capture()
    paint(renderer, hit)
    const painted = await capture()
    model.release()
    mode = 'empty'
    await capture()
    const figure = {
      boxes: model.boxes,
      bones: model.bones,
      start,
      end: stage.gpuBytes3D(),
      pose: difference(rest, posed),
      dent: difference(posed, pressed),
      mark: difference(pressed, painted),
    }
    return { first, sparks, filter, snapped, atlas, before, outlined, after, view, figure, hashes }
  }
  const result = await inspect().finally(async () => {
    simulation.destroy()
    renderer.destroy()
    host.destroy()
    plan.destroy()
    await screen.owner.destroy()
  })
  return { ...result, leaks: screen.owner.bytes() }
}
Object.assign(globalThis, { check })
