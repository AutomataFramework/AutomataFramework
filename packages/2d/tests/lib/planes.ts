import {
  createEngine,
  createSimulation,
  drawFrame,
  editorPanes,
  editorOverlay,
  hashState,
  openRenderer,
  placeSubject,
  position2D,
  step,
  swapContent,
  type Renderer,
} from '@automataframework/core'
import {
  module2D,
  editorModule2D,
  drawOnPlane2D,
  drawRect2D,
  drawSprite2D,
  plane2D,
  shape2D,
  stage2D,
  type Scene2D,
} from '../../src/index.ts'
import { addTexture } from '../../src/draw/sprites.ts'
import { started } from '../../src/renderer/renderer.ts'
import { tileBlocks } from '../../src/draw/tiles.ts'

const width = 96,
  height = 32
const centre = { x: 48, y: 16 }
const plane = { castsShadow: false, receivesLight: false, haze: 0 }
const planes = [
  { ...plane, id: 'ridge', parallax: 0.25, haze: 0.5, depth: -1 },
  { ...plane, id: 'road', parallax: 1 },
  { ...plane, id: 'trees', parallax: 3 },
]
const yard: Scene2D = { format: 1, id: 'yard', kind: 'scene2D', objects: [{ id: 'runner', position2D: centre }] }
const camera = {
  format: 1,
  id: 'follow',
  kind: 'cameras2D',
  zoom: 1,
  follow: { target: 'runner', smoothTicks: 0 },
  shots: [],
}

const block = (first: number) => [first, ...Array(1023).fill(0)]

export function files(scene: Scene2D, tile = 1) {
  const map = {
    format: 1,
    id: 'field',
    kind: 'tilemap2D',
    tiles: 'sheet',
    tileSize: 1,
    layers: [{ id: 'grass', blocks: { '0,0': block(tile), '1,0': block(4) } }],
  }
  const clip = {
    format: 1,
    kind: 'clip2D',
    id: 'blink',
    frames: [
      { id: 'on', picture: 'red', ticks: 2 },
      { id: 'off', picture: 'blue', ticks: 1 },
    ],
    loop: true,
    markers: [],
  }
  const entries = [scene, camera, map, clip]
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [width, height],
    languages: ['en'],
    start: 'play',
    assets: ['sheet', 'red', 'blue'].map((id) => ({ id, kind: 'image', path: id + '.png' })),
    content: entries.map(({ id, kind }) => ({ id, kind, path: id + '.json' })),
  }
  const read = async (path: string) =>
    new TextEncoder().encode(
      JSON.stringify(path === 'automata.json' ? manifest : entries.find((file) => file.id + '.json' === path)),
    )
  return { read }
}

function canvas(across = width, down = height) {
  return Object.assign(document.createElement('canvas'), { width: across, height: down })
}

function reader() {
  const context = canvas().getContext('2d', { willReadFrequently: true })!
  return (image: HTMLCanvasElement) => {
    context.drawImage(image, 0, 0, width, height)
    const data = context.getImageData(0, 0, width, height).data
    return {
      data,
      pixel(x: number, y: number) {
        const at = (y * width + x) * 4
        return Array.from(data.slice(at, at + 3))
      },
    }
  }
}

function sheet(renderer: Renderer) {
  const image = canvas(2, 2)
  const colours = [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]
  image.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(colours), 2, 2), 0, 0)
  addTexture(renderer, 'sheet', image)
  const ramp = canvas(32, 8)
  const pixels = new ImageData(32, 8)
  for (let value = 0; value < 256; value++) pixels.data.set([value, 255 - value, value, 255], value * 4)
  ramp.getContext('2d')!.putImageData(pixels, 0, 0)
  addTexture(renderer, 'ramp', ramp)
}

function swatches(renderer: Renderer) {
  drawSprite2D(renderer, 'sheet', 0, 24, { scale: 4 })
  drawSprite2D(renderer, 'ramp', 8, 24)
}

function cards(renderer: Renderer) {
  drawOnPlane2D(renderer, 'trees', () => {
    drawRect2D(renderer, 44, 12, 8, 8, '#0000ff')
    drawRect2D(renderer, 16, 2, 48, 3, '#0000ff')
    drawSprite2D(renderer, 'sheet', 8, 6, { order: -100, scale: 2, colour: '#00ffff' })
  })
  drawOnPlane2D(renderer, 'ridge', () => {
    drawRect2D(renderer, 44, 12, 8, 8, '#ff0000')
    drawRect2D(renderer, 16, 2, 64, 3, '#ff0000')
    drawSprite2D(renderer, 'sheet', 8, 6, { order: 100, scale: 2 })
    swatches(renderer)
  })
}

export async function planesCheck() {
  const target = canvas()
  document.body.append(target)
  let layered = false
  const scene = { ...yard, planes, tilemaps: ['field'] }
  const { plan, content } = await createEngine()
    .add(module2D({ canvas: target, pixelArt: true, scene: 'yard', pixelsPerUnit: 8 }), editorModule2D())
    .systems({
      onPrepare: [
        (_, renderer) => {
          if (layered) cards(renderer)
          else swatches(renderer)
        },
      ],
    })
    .build(files(yard))
  using renderer = await openRenderer(plan, { parent: document.body })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  sheet(renderer)
  const read = reader()
  let time = 0
  const frame = () => {
    drawFrame(simulation, renderer, (time += 100))
    return read(target)
  }
  const original = frame()
  step(simulation, [])
  const load = async (next: Scene2D, tile = 1) => {
    const built = await createEngine()
      .add(module2D({ scene: 'yard' }))
      .build(files(next, tile))
    swapContent(simulation, built.content)
    return frame()
  }
  layered = true
  simulation.spawn(
    position2D({ x: 44, y: 12 }),
    plane2D({ id: 'road' }),
    shape2D({ width: 8, height: 8, color: '#00ff00' }),
  )
  const plain = await load(scene)
  const blocks = () => Array.from(renderer.shared(tileBlocks).values(), ({ picture }) => picture.atlas)
  const before = blocks()
  const haze = await load({ ...scene, hazeColour: '#113355' }, 3)
  const changed = blocks().map((atlas, index) => atlas !== before[index])
  const same = frame()
  const hash = hashState(simulation)
  editorPanes(renderer, [
    {
      id: 'depth',
      area: { left: 0, top: 0, width, height },
      view: { type: 'layers', view: { position2D: centre, zoom: 1 }, spread: 3 },
      resolution: 1,
      framesPerSecond: 60,
      show: [],
    },
  ])
  const game = frame()
  const pane = read(target.nextElementSibling as HTMLCanvasElement)
  const unchanged = game.data.every((byte, index) => byte === same.data[index]) && hashState(simulation) === hash
  // Reverse draw order while keeping depths. The nearer sheet must still win only in the tilted view.
  const reversed = await load({ ...scene, planes: planes.toReversed() }, 3)
  const overlap = read(target.nextElementSibling as HTMLCanvasElement)
  const stage = renderer.shared(stage2D)
  const world = stage.stageToWorld({ x: 16, y: 8 }, 2)
  const section = (data: Uint8ClampedArray) => Array.from(data.slice(24 * width * 4))
  const sample = (image: typeof plain) => [image.pixel(0, 0), image.pixel(32, 0)]
  return {
    api: started(renderer).cards.owner.gpu.api,
    world,
    back: stage.worldToStage(world),
    unchanged,
    original: section(original.data),
    plain: section(plain.data),
    haze: section(haze.data),
    tiles: [sample(plain), sample(haze)],
    changed,
    order: plain.pixel(8, 6),
    overlap: [reversed.pixel(54, 3), overlap.pixel(54, 3)],
    layers: [36, 48, 72].map((x) => pane.pixel(x, 16)),
  }
}

export async function slowCamera() {
  const target = canvas()
  const { plan, content } = await createEngine()
    .add(module2D({ canvas: target, pixelArt: true, scene: 'yard' }))
    .systems({
      onPrepare: [
        (_, renderer) => {
          for (const [index, layer] of planes.entries())
            drawOnPlane2D(renderer, layer.id, () => drawRect2D(renderer, 80, 4 + index * 8, 2, 4, 'white'))
        },
      ],
    })
    .build(files({ ...yard, planes, camera: 'follow' }))
  using renderer = await openRenderer(plan, { parent: document.body })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const read = reader()
  let shimmer = 0
  for (let frame = 0; frame < 600; frame++) {
    const distance = frame / 32
    placeSubject(simulation, 'runner', { x: centre.x + distance, y: centre.y })
    step(simulation, [])
    drawFrame(simulation, renderer)
    const { data } = read(target)
    for (const [index, layer] of planes.entries()) {
      const left = 80 - Math.round(distance * layer.parallax)
      for (let x = 0; x < width; x++) {
        const expected = x === left || x === left + 1 ? 255 : 16
        if (data[((5 + index * 8) * width + x) * 4] !== expected) shimmer++
      }
    }
  }
  return { api: started(renderer).cards.owner.gpu.api, shimmer }
}

export async function studio() {
  const target = canvas()
  document.body.append(target)
  const lantern = {
    id: 'bulb',
    components: { sprite2D: { picture: 'red', scale: 8, owner: 2 }, clip2D: { clip: 'blink' } },
  }
  const scene = {
    ...yard,
    prefabs: { lamp: { objects: [lantern] } },
    objects: [
      { id: 'west', prefab: 'lamp', position2D: { x: 8, y: 8 } },
      {
        id: 'east',
        prefab: 'lamp',
        position2D: { x: 40, y: 8 },
        overrides: { bulb: { components: { sprite2D: { scale: 4 } } } },
      },
      {
        id: 'base',
        position2D: { x: 8, y: 20 },
        components: { shape2D: { kind: 'rect', width: 8, height: 3, colour: '#00ff00' } },
      },
      { id: 'name', position2D: { x: 65, y: 2 }, components: { label2D: { text: 'Lit', colour: '#ffffff' } } },
    ],
  }
  const { plan, content } = await createEngine()
    .add(module2D({ canvas: target, scene: 'yard' }), editorModule2D())
    .build(files(scene))
  using renderer = await openRenderer(plan, { parent: document.body })
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  for (const id of ['red', 'blue']) {
    const pixel = canvas(1, 1)
    const brush = pixel.getContext('2d')!
    brush.fillStyle = id
    brush.fillRect(0, 0, 1, 1)
    addTexture(renderer, id, pixel)
  }
  const read = reader()
  const frame = () => {
    drawFrame(simulation, renderer)
    return read(target)
  }
  const first = frame()
  const hash = hashState(simulation)
  editorOverlay(renderer, {
    marks: [{ type: 'outline', thing: 'west/bulb', colour: 'white', behind: 'onTop', layer: 'selection' }],
  })
  const again = frame()
  const layer = target.nextElementSibling as HTMLCanvasElement
  const outlined = layer
    .getContext('2d')!
    .getImageData(15, 10, 2, 3)
    .data.some((byte) => byte > 0)
  const clean = first.data.every((byte, index) => byte === again.data[index]) && hash === hashState(simulation)
  const ticks = [first.pixel(10, 10)]
  for (let tick = 0; tick < 3; tick++) {
    step(simulation, [])
    ticks.push(frame().pixel(10, 10))
  }
  const label = first.data.some((byte, index) => index % 4 === 0 && Math.floor(index / 4) % width > 64 && byte > 120)
  return { ticks, clean, outlined, label, base: first.pixel(9, 21), small: [first.pixel(41, 10), first.pixel(45, 10)] }
}
