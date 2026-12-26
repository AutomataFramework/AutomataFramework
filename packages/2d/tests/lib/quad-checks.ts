import { vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import {
  createEngine,
  gameTick,
  clipMarker2D,
  observe,
  playAnimation2D,
  ticksPerSecond,
  createSimulation,
  drawFrame,
  openRenderer,
  position2D,
  step,
  type Manifest,
  type Renderer,
} from '@automataframework/core'
import type { ShaderSource } from '@automataframework/core/render'
import {
  module2D,
  playClip2D,
  drawSprite2D,
  sprite2D,
  spriteStyle2D,
  drawRect2D,
  type SpriteOptions2D,
} from '../../src/index.ts'
import { addTexture } from '../../src/draw/sprites.ts'
import { beginFrame, clear2D, present, started } from '../../src/renderer/renderer.ts'

const tint: ShaderSource = {
  name: 'tint',
  features: [],
  parameters: [],
  inputs: [{ name: 'ink', type: 'vec3' }],
  build({ input }) {
    return { colour: vec4(input('ink') as Node<'vec3'>, 1) }
  },
}
const shader = {
  format: 1,
  kind: 'shader',
  id: 'flag',
  source: 'tint',
  use: 'material',
  fields: [{ id: 'ink', label: 'Ink', type: 'colour', start: '#00ffff' }],
}
const size = 24
const colours = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 255],
]
const white = [255, 255, 255]
const black = [0, 0, 0]

function canvas(width: number) {
  return Object.assign(document.createElement('canvas'), { width, height: width })
}

// Invert the turn at each pixel centre, then look up the nearest of the four source texels.
function reference(x: number, y: number, options: SpriteOptions2D) {
  const angle = options.rotation ?? 0
  const scale = 4 / (options.pixelsPerUnit ?? 1)
  const dx = x + 0.5 - 8,
    dy = y + 0.5 - 8
  const across = (dx * Math.cos(angle) + dy * Math.sin(angle)) / scale
  const down = (dy * Math.cos(angle) - dx * Math.sin(angle)) / scale
  const column = Math.floor((options.flipX ? -across : across) + options.pivot![0] * 2)
  const row = Math.floor((options.flipY ? -down : down) + options.pivot![1] * 2)
  if (column < 0 || row < 0 || column >= 2 || row >= 2) return black
  const pixel = colours[row * 2 + column]!
  return pixel.map((value, channel) => (options.colour ? (value * [51, 102, 153][channel]!) / 255 : value))
}

function readPixels(target: HTMLCanvasElement) {
  const read = canvas(size).getContext('2d', { willReadFrequently: true })!
  return function pixels() {
    read.drawImage(target, 0, 0)
    const bytes = read.getImageData(0, 0, size, size).data
    return (x: number, y: number) => Array.from(bytes.slice((y * size + x) * 4, (y * size + x) * 4 + 3))
  }
}

type Pixels = ReturnType<typeof readPixels>

function compareSprites(device: Renderer, pixels: Pixels) {
  const errors: Record<string, number> = {}
  const cases: Record<string, SpriteOptions2D> = {
    corner: { pivot: [0, 0], rotation: Math.PI / 2 },
    flipX: { flipX: true },
    flipY: { flipY: true },
    colour: { colour: '#336699' },
    density: { pixelsPerUnit: 2 },
    nearest: { filter: 'nearest', rotation: 0.43 },
    anchor: { pivot: [0, 0], flipX: true, flipY: true },
  }
  for (const [name, style] of Object.entries(cases)) {
    const options: SpriteOptions2D = { pivot: [0.5, 0.5], scale: 4, ...style }
    clear2D(device, 'black')
    drawSprite2D(device, 'flag', 8, 8, options)
    present(device)
    const pixel = pixels()
    let differences = 0
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const actual = pixel(x, y)
        if (reference(x, y, options).some((byte, index) => actual[index] !== byte)) differences++
      }
    errors[name] = differences
  }
  return errors
}

function sampleTextures(device: Renderer, pixels: Pixels) {
  const image = canvas(2)
  const pen = image.getContext('2d')!
  pen.putImageData(new ImageData(new Uint8ClampedArray(colours.flatMap((rgb) => rgb.concat(255))), 2, 2), 0, 0)
  addTexture(device, 'flag', image)
  const errors = compareSprites(device, pixels)
  clear2D(device, 'black')
  drawSprite2D(device, 'flag', 0, 0, { filter: 'linear', scale: 4 })
  drawSprite2D(device, 'flag', 8, 0, { filter: 'nearest', scale: 4 })
  present(device)
  const filters = [pixels()(3, 0), pixels()(11, 0)]
  pen.putImageData(
    new ImageData(new Uint8ClampedArray([127, 128, 0, 255].flatMap((alpha) => white.concat(alpha))), 2, 2),
    0,
    0,
  )
  addTexture(device, 'edge', image)
  clear2D(device, 'black')
  drawSprite2D(device, 'edge', 0, 0, { cutout: 0.5 })
  present(device)
  const edge = [pixels()(0, 0), pixels()(1, 0)]
  pen.fillStyle = 'white'
  pen.fillRect(0, 0, 2, 2)
  addTexture(device, 'plain', image)
  return { errors, filters, edge }
}

function layerSprites(device: Renderer, pixels: Pixels) {
  beginFrame(device)
  const stats = started(device).cards.owner.renderer.info.render
  const before = stats.drawCalls
  const layers = ['#ff0000', '#00ff00', '#0000ff']
  layers.forEach((colour, index) => drawSprite2D(device, 'plain', index * 2, 0, { colour, scale: 3, order: 1 - index }))
  present(device)
  const draws = stats.drawCalls - before
  const row = pixels()
  const order = [row(4, 1), row(6, 1), row(8, 1)]
  beginFrame(device)
  drawSprite2D(device, 'plain', 0, 0, { order: 1, colour: 'red' })
  drawRect2D(device, 0, 0, 6, 2, 'green')
  drawSprite2D(device, 'plain', 2, 0, { order: -1, colour: 'red' })
  drawSprite2D(device, 'plain', 4, 0, { colour: 'blue' })
  present(device)
  const mixed = [pixels()(0, 0), pixels()(2, 0), pixels()(4, 0)]
  return { order, draws, mixed }
}

export async function quadChecks() {
  const target = canvas(size)
  const clip = {
    format: 1,
    kind: 'clip2D',
    id: 'blink',
    loop: true,
    markers: [],
    frames: [
      { id: 'on', picture: 'flag', ticks: 2 },
      { id: 'off', picture: 'plain', ticks: 1 },
    ],
  }
  const manifest: Manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [size, size],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: [shader, clip].map(({ kind, id }) => ({ kind, id, path: id + '.json' })),
  }
  const file = (path: string) =>
    JSON.stringify(path === 'automata.json' ? manifest : path === 'flag.json' ? shader : clip)
  const { plan, content } = await createEngine()
    .add(module2D({ canvas: target, shaders: [tint] }))
    .build({ read: async (path) => new TextEncoder().encode(file(path)) })
  using device = await openRenderer(plan, {
    parent: document.body,
    manifest,
    read: async (path) => new Blob([file(path)]),
  })
  const pixels = readPixels(target)
  const textures = sampleTextures(device, pixels)
  const layers = layerSprites(device, pixels)
  using simulation = createSimulation(plan, content, { players: 1, seed: 3 })
  simulation.spawn(
    position2D({ x: 2, y: 2 }),
    sprite2D({ id: 'plain' }),
    spriteStyle2D({ pivot: [1, 1], shader: 'flag', params: { ink: '#ffc080' } }),
  )
  simulation.spawn(position2D({ x: 2, y: 0 }), sprite2D({ id: 'plain' }), spriteStyle2D({ shader: 'flag' }))
  const actor = simulation.spawn(position2D({ x: 4, y: 0 }), sprite2D({ id: 'plain' }))
  playClip2D(simulation, actor, 'blink')
  const frames = Array.from({ length: 4 }, () => {
    drawFrame(simulation, device)
    const pixel = pixels()(4, 0)
    step(simulation, [])
    return pixel
  })
  return {
    frames,
    api: started(device).cards.owner.gpu.api,
    ...textures,
    ...layers,
    shaders: [pixels()(0, 0), pixels()(2, 0)],
  }
}

export async function markerTicks() {
  const target = canvas(size)
  const clip = {
    id: 'light',
    kind: 'clip2D',
    format: 1,
    loop: true,
    frames: [
      { id: 'on', picture: 'lit', ticks: 2 },
      { id: 'off', picture: 'dark', ticks: 1 },
    ],
    propertyTracks: [
      {
        id: 'move',
        target: { trait: 'position2D', field: 'x' },
        keys: [
          { id: 'from', at: 0, value: 0, ease: 'inQuad' },
          { id: 'to', at: 2, value: 4 },
        ],
      },
    ],
    markers: [{ id: 'blink', name: 'light', frame: 'on' }],
  }
  const animation = {
    id: 'lights',
    kind: 'animation2D',
    format: 1,
    parameters: {},
    layers: [{ id: 'lamp', start: 'on', states: [{ id: 'on', clip: 'light' }], transitions: [] }],
  }
  const files = [clip, animation]
  const manifest: Manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [size, size],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: files.map(({ id, kind }) => ({ id, kind, path: id + '.json' })),
  }
  const read = async (path: string) =>
    new TextEncoder().encode(
      JSON.stringify(path === 'automata.json' ? manifest : files.find((file) => file.id + '.json' === path)),
    )
  const ticks: number[] = []
  const { plan, content } = await createEngine()
    .add(module2D({ canvas: target }))
    .observers(observe(clipMarker2D, (simulation) => ticks.push(gameTick(simulation))))
    .build({ read })
  using device = await openRenderer(plan, {
    parent: document.body,
    manifest,
    read: async (path) => new Blob([await read(path)]),
  })
  for (const [id, colour] of [
    ['lit', 'white'],
    ['dark', 'black'],
  ] as const) {
    const texture = canvas(2)
    const pen = texture.getContext('2d')!
    pen.fillStyle = colour
    pen.fillRect(0, 0, 2, 2)
    addTexture(device, id, texture)
  }
  return [30, 60, 144].map((fps) => {
    using simulation = createSimulation(plan, content, { players: 1, seed: 3 })
    const actor = simulation.spawn(position2D, sprite2D({ id: 'lit' }))
    const positions: number[] = []
    playAnimation2D(simulation, actor, 'lights')
    ticks.length = 0
    let draws = 0
    for (let tick = 0; tick < 12; tick++) {
      step(simulation, [])
      positions.push(actor.get(position2D)!.x)
      while (draws * ticksPerSecond < (tick + 1) * fps) {
        drawFrame(simulation, device)
        draws++
      }
    }
    return { draws, positions, ticks: [...ticks] }
  })
}
