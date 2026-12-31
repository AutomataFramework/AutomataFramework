import {
  createEngine,
  createSimulationHost,
  loadGame,
  replaceContent,
  createSimulation,
  drawFrame,
  editorOverlay,
  placeSubject,
  hashState,
  openRenderer,
  type Renderer,
  type Manifest,
} from '@automataframework/core'
import { filterAccess, filterRunner, openRenderOwner, paletteSnapFilter } from '@automataframework/core/render'
import {
  editorModule2D,
  changeObject2D,
  module2D,
  drawSprite2D,
  drawOnPlane2D,
  drawRect2D,
  type Scene2D,
} from '@automataframework/2d'
import { module3D, render as sceneRender } from '@automataframework/3d'
import { vintageLook } from '@automataframework/3d/vintage'
import { modernLook } from '@automataframework/3d/modern'
import { atmospherePresets } from '@automataframework/3d/scene'

const colours = ['#190b34', '#3490ab', '#eb9945', '#af385d', '#f8edc1'] as const
const snap = { id: 'inks', name: 'paletteSnap', settings: { palette: 'inks' }, on: false }
const paper = { format: 1, kind: 'palette', id: 'inks', colours }
const base = atmospherePresets['vintage-day']!
const air = { ...base, id: 'mist', daylight: [1, 1, 1], fog: { ...base.fog, colour: [0.2, 0.4, 0.7], density: 0.14 } }
const plane = { castsShadow: false, receivesLight: true, haze: 0 }
const yard: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'yard',
  atmosphere: 'mist',
  filters: [snap],
  planes: [
    { ...plane, id: 'wall', parallax: 0.5, depth: -2 },
    { ...plane, id: 'floor', parallax: 1, depth: 0 },
    { ...plane, id: 'screen', parallax: 1.5, depth: 1, castsShadow: true, receivesLight: false },
  ],
  objects: [
    {
      id: 'sun',
      components: {
        light3D: { type: 'sun', id: 'sun', direction3D: { x: 1, y: 0, z: 1 }, lux: 40000, colour: '#ffffff' },
      },
    },
    {
      id: 'bulb',
      position2D: { x: 48.5, y: 48.5 },
      components: {
        light3D: {
          type: 'point',
          id: 'lamp',
          position3D: { x: 0, y: 0, z: 1 },
          lumens: 500,
          colour: '#ff4000',
          range: 2,
        },
      },
    },
  ],
}
const paint = {
  paper: ['#886655'],
  bent: ['#886655'],
  'bent-normal': ['#008080'],
  screen: ['#f06022', 'transparent'],
} as const
async function image(path: string) {
  const row = paint[path.split('.')[0] as keyof typeof paint]
  const canvas = new OffscreenCanvas(row.length, 1)
  const brush = canvas.getContext('2d')!
  row.forEach((ink, x) => {
    brush.fillStyle = ink
    brush.fillRect(x, 0, 1, 1)
  })
  return canvas.convertToBlob()
}
const entries = [yard, paper, air]
const manifest: Manifest = {
  format: 1,
  id: 'test',
  name: 'Test',
  size: [96, 96],
  start: 'play',
  languages: ['en'],
  content: entries.map(({ kind, id }) => ({ kind, id, path: id + '.json' })),
  assets: Object.keys(paint).map((id) => ({ kind: 'image', id, path: id + '.png' })),
}
const file = (path: string) =>
  JSON.stringify(path === 'automata.json' ? manifest : entries.find((item) => item.id + '.json' === path))
type Api = 'webgpu' | 'webgl2'

function blended(renderer: Renderer) {
  const stripe = (x: number, order: number, colour: string) =>
    drawSprite2D(renderer, 'paper', x, 0, { scale: 96, shading: 'raw', cutout: 0, order, colour })
  drawOnPlane2D(renderer, 'screen', () => stripe(80, -1, '#ffffff'))
  stripe(60, 10, '#0000ff')
  stripe(20, 5, '#ff0000')
  stripe(40, 5, '#00ff00')
  drawOnPlane2D(renderer, 'wall', () => stripe(0, 5, '#ffffff'))
}

export async function stage(api: Api) {
  history.replaceState(null, '', '?cold')
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  const { programs } = owner
  let mode = 'fog'
  function draw(renderer: Renderer) {
    const solid = { cutout: 0.5, scale: 96 }
    if (mode === 'blended') return blended(renderer)
    if (mode === 'fog') {
      drawOnPlane2D(renderer, 'wall', () => drawSprite2D(renderer, 'paper', 0, 0, solid))
      drawSprite2D(renderer, 'paper', 0, 48, solid)
      drawSprite2D(renderer, 'paper', 0, 80, { ...solid, shading: 'raw' })
    } else if (mode === 'palette') {
      for (let index = 0; index < 96; index++) {
        const hex = ((index * 175971) % 16777216).toString(16).padStart(6, '0')
        drawRect2D(renderer, index, 0, 1, 96, '#' + hex)
      }
    } else {
      drawSprite2D(renderer, mode === 'bent' ? 'bent' : 'paper', 0, 0, {
        ...solid,
        shading: mode === 'unlit' ? 'unlit' : 'lit',
        ...(mode === 'explicit' && { normalMap: 'bent-normal' }),
      })
      if (mode === 'shadow' || mode === 'no-caster')
        drawOnPlane2D(renderer, 'screen', () =>
          drawSprite2D(renderer, 'screen', 32, 12, {
            scale: 16,
            cutout: 0.5,
            shading: 'lit',
            ...(mode === 'no-caster' && { castsShadow: false }),
          }),
        )
    }
  }
  const { plan, content } = await createEngine()
    .add(
      module3D({ looks: [vintageLook(), modernLook()] }),
      module2D({ pixelsPerUnit: 16, scene: 'yard', filters: [paletteSnapFilter] }),
    )
    .systems({ onDraw: [draw] })
    .build({
      read: async (path) => new TextEncoder().encode(file(path)),
    })
  using host = createSimulationHost()
  const loaded = await loadGame(async (path) => file(path), host, { kinds: Object.fromEntries(plan.kinds) })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  using renderer = await openRenderer(plan, {
    host,
    canvas,
    parent: document.body,
    manifest,
    read: async (path) => (path.endsWith('.png') ? image(path) : new Blob([file(path)])),
  })
  using simulation = createSimulation(plan, content, { seed: 1, players: 1 })
  const look = renderer.shared(sceneRender)
  look.quality(2)
  function settings(shadows = true, bloom = false, on = false, paletteTable: 0 | 64 = 0, dither = 0) {
    const { passes } = look.look3D()
    look.setLook3D({
      gridLines: 0,
      filters: [{ ...snap, on, settings: { ...snap.settings, dither } }],
      passes: {
        ...passes,
        medium: { ...passes.medium, paletteTable, shadowCascades: shadows ? 1 : 0, bloom: bloom ? 1 : 0 },
      },
    })
  }
  async function render(next: string, run = simulation) {
    mode = next
    drawFrame(run, renderer)
    const pixels = await look.readScreen3D()
    return (x: number, y: number) => Array.from(pixels.slice((y * 96 + x) * 4, (y * 96 + x) * 4 + 3))
  }
  async function restart() {
    renderer.shutdown()
    using next = createSimulation(plan, content, { seed: 1, players: 1 })
    const frame = await render('flat', next)
    return frame(48, 48)
  }
  settings()
  const stripes = await render('blended')
  const raw = look.trace3D().find((pass) => pass.node === 'raw')!
  const fog = await render('fog')
  const flat = await render('flat')
  const vintageRestart = await restart()
  const bent = await render('bent')
  const explicit = await render('explicit')
  const skipped = await render('no-caster')
  const shadow = await render('shadow')
  settings(false)
  const clear = await render('shadow')
  settings(false, true)
  const bloom = await render('shadow')
  settings()
  const source = await render('palette')
  settings(true, false, true)
  const snapped = await render('palette')
  const filter = await paletteSnapFilter.open!(manifest, async (path) => new Blob([file(path)]))
  const runner = filterRunner(owner, [filter], [{ ...snap, on: true }])
  const frame = { width: 96, height: 96, tick: 0, tickProgress: 0, milliseconds: 0 }
  const output = runner.draw(owner.targets.get('screen'), frame, filterAccess())
  const drawn = await owner.read(output)
  const sameBytes = (await look.readScreen3D()).every((byte, index) => byte === drawn[index])
  runner.destroy()
  const before = owner.bytes().textures
  const allocate = owner.texture
  let builds = 0
  owner.texture = (name, description) => {
    if (name === 'palette:inks') builds++
    return allocate(name, description)
  }
  settings(true, false, true, 64)
  const table = await render('palette')
  const bytes = owner.bytes().textures - before
  await render('palette')
  const changed = replaceContent('inks', JSON.stringify({ ...paper, colours: ['#000000', '#ffffff'] }), host)
  if (!changed.ok) throw Error(JSON.stringify(changed.problems))
  const replaced = await render('palette')
  await render('palette')
  const rebuilds = builds
  settings(true, false, true, 64, 1)
  const dithered = await render('palette')
  const repeat = await render('palette')
  owner.texture = allocate
  const sampleRow = (picture: typeof table) => Array.from({ length: 96 }, (_, x) => picture(x, 40))
  const block = (picture: typeof table) =>
    Array.from({ length: 384 }, (_, index) => picture(index % 96, Math.floor(index / 96)))
  settings()
  changeObject2D(simulation, 'sun', {
    plane: 'screen',
    position2D: { x: 32, y: 12 },
    components: {
      occluder2D: {
        polygon: [
          { x: 0, y: 0 },
          { x: 16, y: 0 },
          { x: 16, y: 16 },
          { x: 0, y: 16 },
        ],
      },
    },
  })
  // The pipeline list only reports completed builds. Capture the requested state for each wall draw.
  const shadowCulling: string[] = []
  const program = programs.program
  programs.program = (shader, choice, state) => {
    if (shader.name === 'forward mesh' && choice?.features?.includes('RETRO') && choice.features.includes('DEPTH_ONLY'))
      shadowCulling.push(state?.cull ?? 'none')
    return program(shader, choice, state)
  }
  const blocked = await render('flat')
  changeObject2D(simulation, 'sun', { components: { occluder2D: { oneWay: false } } })
  const both = await render('flat')
  changeObject2D(simulation, 'sun', { components: { occluder2D: { oneWay: true } } })
  const oneWay = await render('flat')
  programs.program = program
  changeObject2D(simulation, 'sun', { position2D: { x: 64, y: 12 } })
  const moved = await render('flat')
  look.look('modern')
  look.quality(1)
  const physical = await render('flat')
  const modernRestart = await restart()
  const lowered = look.lowered().filter((row) => row.pass === 'shading')
  const unlit = await render('unlit')
  changeObject2D(simulation, 'bulb', { position2D: { x: 300, y: 300 } })
  const distant = await render('flat')
  return {
    sameBytes,
    table: sampleRow(table),
    replaced: sampleRow(replaced),
    bytes,
    rebuilds,
    dithered: block(dithered),
    repeat: block(repeat),
    vintageRestart,
    modernRestart,
    both: both(24, 20),
    shadowCulling,
    occluder: [blocked(24, 20), blocked(40, 20), blocked(14, 20), oneWay(24, 20), moved(24, 20), moved(56, 20)],
    blended: { draws: raw.draws, pixels: [10, 30, 50, 70, 90].map((x) => stripes(x, 48)) },
    explicit: explicit(48, 48),
    skipped: skipped(24, 20),
    api: look.rendererName3D(),
    fog: [fog(4, 24), fog(48, 24), fog(48, 64), fog(48, 88)],
    flat: flat(48, 48),
    bent: bent(48, 48),
    shadow: [shadow(24, 20), clear(24, 20), shadow(40, 20), bloom(40, 20), shadow(56, 20)],
    physical: physical(48, 48),
    distant: distant(48, 48),
    lowered,
    unlit: unlit(48, 48),
    restored: look.lowered().filter((row) => row.pass === 'shading'),
    colours,
    palette: Array.from({ length: 96 }, (_, x) => [source(x, 40), snapped(x, 40)] as const),
  }
}

export async function moveLamp(api: Api) {
  const canvas = document.createElement('canvas')
  document.body.append(canvas)
  await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  let moved: () => void
  const drag = new Promise<void>((resolve) => {
    moved = resolve
  })
  const { plan, content } = await createEngine()
    .add(
      module2D({ scene: 'yard', pixelsPerUnit: 16, filters: [paletteSnapFilter] }),
      module3D({ looks: [vintageLook()] }),
      editorModule2D({
        move(name, position2D) {
          placeSubject(simulation, name, position2D)
          moved()
        },
      }),
    )
    .systems({
      onDraw: [(renderer) => drawSprite2D(renderer, 'paper', 0, 0, { scale: 96, cutout: 0.5, shading: 'lit' })],
    })
    .build({ read: async (path) => new TextEncoder().encode(file(path)) })
  using renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest,
    read: async (path) => (path.endsWith('.png') ? image(path) : new Blob([file(path)])),
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 4 })
  const look = renderer.shared(sceneRender)
  look.quality(2)
  const frame = () => {
    drawFrame(simulation, renderer)
    return look.readScreen3D()
  }
  const first = await frame()
  const before = hashState(simulation)
  editorOverlay(renderer, {
    marks: [{ type: 'outline', thing: 'bulb', layer: 'lights', behind: 'onTop', colour: '#ffffff' }],
  })
  const second = await frame()
  const clean = first.every((byte, index) => byte === second[index]) && before === hashState(simulation)
  const layer = canvas.nextElementSibling as HTMLCanvasElement
  const ring = (x: number) =>
    layer
      .getContext('2d')!
      .getImageData(x + 4, 47, 3, 3)
      .data.some((byte) => byte > 0)
  const selected = ring(48)
  canvas.dataset.ready = 'yes'
  await drag
  const movedFrame = await frame()
  const red = (pixels: typeof first, x: number) => pixels[(48 * 96 + x) * 4]!
  return {
    clean,
    selected,
    moved: ring(24) && !ring(48),
    excluded: layer.dataset.film,
    from: [red(first, 48), red(first, 24)],
    to: [red(movedFrame, 48), red(movedFrame, 24)],
  }
}
