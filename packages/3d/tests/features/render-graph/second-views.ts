import { createSimulation, defineGame, drawFrame, engineFor, openRenderer } from '@automataframework/core'
import { openRenderOwner, type GpuTexture, type RenderOwner, type RenderTexture } from '@automataframework/core/render'
import {
  camera,
  clear3D,
  createRenderTexture,
  drawBox,
  drawSprite3D,
  module3D,
  plainLook,
  releaseView,
  render,
  renderView,
} from '../../../src/index.ts'
import { modernLook } from '../../../src/modern.ts'
import { manifest } from '../../lib/blockout/game.ts'

const shot = (x: number) => ({
  position3D: { x, y: 0, z: 4 },
  target3D: { x, y: 0, z: 0 },
  near: 0.1,
  far: 100,
  projection: { type: 'perspective' as const, fieldOfView: 45 },
})

function memory(owner: RenderOwner) {
  type Resource = { _listeners?: { dispose?: unknown[] } }
  type Draw = { material: Resource; geometry: Resource; object: Resource; lightsNode: Resource }
  const { _objects } = owner.renderer as unknown as { _objects: { _renderObjects: Set<Draw> } }
  const resources = new Set<Resource>()
  for (const { material, geometry, object, lightsNode } of _objects['_renderObjects'])
    for (const resource of [material, geometry, object, lightsNode]) resources.add(resource)
  const listeners = [...resources].reduce((sum, item) => sum + (item['_listeners']?.dispose?.length ?? 0), 0)
  return { ...owner.bytes(), listeners }
}

const centre = async (texture: RenderTexture) => {
  const at = (24 * 48 + 24) * 4
  return Array.from((await texture.read()).slice(at, at + 3))
}

const idle = () => {}

export async function cameras(api: 'webgpu' | 'webgl2') {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  const open = (name: string) => createRenderTexture(owner, name, { width: 48, height: 48, colour: 'rgba8unorm' })
  let before: () => void = idle
  let update: () => void = idle
  let screen: RenderTexture | undefined
  let colour = '#ff0000'
  const game = defineGame({
    modules: [
      module3D({
        looks: [plainLook(), modernLook()],
        beforeDraw3D: () => before(),
        nodes: [{ name: 'security', reads: [], writes: [], build: () => ({}), update: () => update() }],
      }),
    ],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_, renderer) => {
          clear3D(renderer, '#000000')
          camera(renderer, shot(-5))
          drawBox(renderer, { position3D: { x: 0, y: 0, z: 0 }, color: colour, owner: 1 })
          if (screen)
            drawSprite3D(renderer, screen, { position3D: { x: 5, y: 0, z: 0 }, pixelsPerUnit: 16, shading: 'raw' })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  using renderer = await openRenderer(plan, {
    parent: document.body,
    canvas,
    manifest: { ...manifest, size: [64, 64] },
    read: async () => new Blob(),
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const stage = renderer.shared(render)
  const passes = structuredClone(stage.look().passes)
  passes.high.views = 2
  stage.quality(3)
  stage.setLook({ passes })
  let time = 0
  const draw = () => drawFrame(simulation, renderer, (time += 100))
  const first = open('Gate'),
    second = open('Hall'),
    third = createRenderTexture(owner, 'Yard', {
      width: 48,
      height: 48,
      colour: 'rgba8unorm',
      depth: true,
      owner: true,
    })
  before = () =>
    renderView(owner, third, {
      camera: shot(0),
      clip: { normal3D: { x: 0, y: 0, z: -1 }, distance: 1 },
    })
  draw()
  const clipped = await centre(third)
  before = () => renderView(owner, third, { camera: shot(0) })
  draw()
  const original = await centre(third)
  const label = await owner.renderer.readRenderTargetPixelsAsync(third.target, 24, 24, 1, 1, 1)
  screen = first
  before = () => renderView(owner, first, { camera: shot(0) })
  update = () => {
    renderView(owner, second, { camera: shot(5) })
    renderView(owner, third, { camera: shot(5) })
  }
  draw()
  colour = '#00ff00'
  draw()
  const trace = stage.trace3D()
  const pictures = await Promise.all([first, second, third].map(centre))
  draw()
  const next = await centre(second)
  screen = undefined
  update = idle
  for (const into of [first, second, third]) releaseView(owner, into)
  let current: RenderTexture
  before = () => renderView(owner, current, { camera: shot(0) })
  function cycle() {
    current = open('Portrait')
    draw()
    releaseView(owner, current)
  }
  cycle()
  const start = memory(owner)
  for (let index = 0; index < 100; index++) cycle()
  const end = memory(owner)
  const result = { api: owner.gpu.api, trace, clipped, original, label: label[0], pictures, next, start, end }
  if (api === 'webgl2') return { ...result, temporal: undefined }
  before = idle
  stage.setLook('modern')
  stage.setLook({ passes, jitter: false })
  draw()
  const velocity: GpuTexture[] = []
  const allocate = owner.texture
  owner.texture = (name, description) => {
    const picture = allocate(name, description)
    if (name === 'velocity') velocity.push(picture)
    return picture
  }
  const left = open('Left'),
    right = open('Right')
  let x = 0
  before = () => {
    renderView(owner, left, { camera: shot(x) })
    renderView(owner, right, { camera: shot(0) })
  }
  draw()
  draw()
  const motion = () => Promise.all(velocity.map(async (picture) => Array.from(await owner.read(picture))))
  const still = await motion()
  x = 0.3
  draw()
  const moved = await motion()
  const nodes = stage
    .trace3D()
    .filter((row) => !row.skipped)
    .map((row) => row.node)
  owner.texture = allocate
  releaseView(owner, left)
  releaseView(owner, right)
  return { ...result, temporal: { still, moved, nodes } }
}
