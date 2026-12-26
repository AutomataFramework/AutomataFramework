import {
  createEngine,
  createSimulation,
  drawFrame,
  hashState,
  openRenderer,
  type Manifest,
  type Renderer,
} from '@automataframework/core'
import { openRenderOwner, type ShaderSource } from '@automataframework/core/render'
import {
  clear2D,
  copyBackBuffer2D,
  drawGroup2D,
  drawRect2D,
  drawSprite2D,
  module2D,
  type Scene2D,
} from '@automataframework/2d'
import { waterShader2D } from '@automataframework/2d/shaders'
import { screenUV, vec2 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'

const square = { picture: 'white', colour: '#ff0000', scale: 16 }
const scene: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'pool',
  objects: [
    { id: 'sky', components: { shape2D: { kind: 'rect', width: 64, height: 64, colour: '#0000ff' } } },
    { id: 'right', parent: 'pair', position2D: { x: 16, y: 10 }, components: { sprite2D: square } },
    { id: 'pair', components: { group2D: { opacity: 0.5, margin: 2 } } },
    { id: 'nested', parent: 'pair', components: { group2D: {} } },
    { id: 'left', parent: 'nested', position2D: { x: 8, y: 10 }, components: { sprite2D: square } },
    {
      id: 'blocker',
      components: {
        occluder2D: {
          polygon: [
            { x: 0, y: 0 },
            { x: 64, y: 0 },
            { x: 0, y: 64 },
          ],
        },
      },
    },
    {
      id: 'water',
      position2D: { x: 0, y: 32 },
      components: { backBuffer2D: {}, sprite2D: { picture: 'white', scale: 64, shader: 'pool-water' } },
    },
  ],
}
const sample: ShaderSource = {
  name: 'sample',
  features: [],
  parameters: [],
  inputs: [{ name: 'backBuffer', type: 'texture' }],
  build({ input }) {
    return { colour: (input('backBuffer') as TextureNode).sample(vec2(0.5)) }
  },
}
const pass: ShaderSource = {
  name: 'pass',
  features: [],
  parameters: [],
  inputs: [{ name: 'image', type: 'texture' }],
  build({ input }) {
    return { colour: (input('image') as TextureNode).sample(screenUV) }
  },
}
const shaders = [waterShader2D, sample, pass] as const
const files = [
  scene,
  ...shaders.map(({ name }, index) => ({
    format: 1,
    kind: 'shader',
    id: index ? name : 'pool-water',
    source: name,
    use: 'filter',
    fields: [],
  })),
] as const
const manifest: Manifest = {
  format: 1,
  id: 'pond',
  name: 'Pond',
  languages: ['en'],
  start: 'play',
  size: [64, 64],
  assets: [{ kind: 'image', id: 'white', path: 'white.png' }],
  content: files.map(({ id, kind }) => ({ kind, id, path: id + '.json' })),
}
const json = (path: string) =>
  JSON.stringify(path === 'automata.json' ? manifest : files.find((file) => path === file.id + '.json'))

function hand(renderer: Renderer) {
  clear2D(renderer, '#0000ff')
  drawGroup2D(renderer, { opacity: 0.5, shader: 'pass' }, () => {
    drawSprite2D(renderer, 'white', 8, 10, square)
    drawSprite2D(renderer, 'white', 16, 10, square)
  })
  copyBackBuffer2D(renderer)
  drawRect2D(renderer, 0, 0, 64, 32, '#00ff00')
  drawSprite2D(renderer, 'white', 0, 32, { scale: 64, shader: 'pool-water' })
  copyBackBuffer2D(renderer, { area: { left: 10, top: 10, width: 8, height: 8 } })
  drawSprite2D(renderer, 'white', 48, 48, { scale: 16, shader: 'sample' })
}
export async function pictures(api: 'webgpu' | 'webgl2') {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  let mode = 'scene'
  const { plan, content } = await createEngine()
    .add(module2D({ scene: 'pool', shaders }))
    .systems({
      onDraw: [
        (renderer) => {
          if (mode === 'hand') hand(renderer)
          if (mode === 'empty') clear2D(renderer)
        },
      ],
    })
    .build({ read: async (path) => new TextEncoder().encode(json(path)) })
  const paint = new OffscreenCanvas(1, 1)
  const brush = paint.getContext('2d')!
  brush.fillStyle = '#ffffff'
  brush.fillRect(0, 0, 1, 1)
  using renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest,
    read: async (path) => (path === 'white.png' ? paint.convertToBlob() : new Blob([json(path)])),
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 8 })
  const before = hashState(simulation)
  const copy = new OffscreenCanvas(64, 64).getContext('2d', { willReadFrequently: true })!
  async function frame(next: string) {
    // WebKit keeps one snapshot of a WebGPU canvas per animation frame.
    await new Promise(requestAnimationFrame)
    mode = next
    drawFrame(simulation, renderer)
    copy.drawImage(canvas, 0, 0)
    const pixels = copy.getImageData(0, 0, 64, 64).data
    const at = (x: number, y: number) => Array.from(pixels.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 3))
    return { row: [12, 20, 28, 36].map((x) => at(x, 18)), mirror: at(20, 45), edge: at(20, 33), crop: at(52, 52) }
  }
  await frame('empty')
  const baseline = owner.bytes().textures
  const first = await frame('scene')
  const bytes = owner.bytes().textures
  for (let index = 0; index < 8; index++) drawFrame(simulation, renderer)
  const stable = owner.bytes().textures === bytes
  const second = await frame('hand')
  const restored = await frame('scene')
  await frame('empty')
  return {
    api: owner.gpu.api,
    first,
    second,
    restored,
    stable,
    baseline,
    end: owner.bytes().textures,
    unchanged: before === hashState(simulation),
  }
}
