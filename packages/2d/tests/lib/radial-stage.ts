import {
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  type Module,
  type Manifest,
  type Renderer,
} from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { module2D, drawRect2D, type Scene2D } from '../../src/index.ts'
import { started } from '../../src/renderer/renderer.ts'
import { lightModule2D, drawLight2D, drawOccluder2D } from '../../src/light/index.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'

export const dark = { id: 'night', type: 'ambient', colour: '#000000' } as const
export const torch = { id: 'torch', type: 'point', radius: 128, colour: '#ffffff', falloff: 'none' } as const
export const box = (width: number, height: number) => [
  { x: 0, y: 0 },
  { x: width, y: 0 },
  { x: width, y: height },
  { x: 0, y: height },
]
export function pillar(renderer: Renderer, x: number, y: number, width: number, height: number, litInside = false) {
  drawOccluder2D(renderer, { polygon: box(width, height), litInside }, { x, y })
}
export async function stage(
  api: Api,
  width: number,
  height: number,
  pixelArt = true,
  lighting = true,
  scene?: Scene2D,
  director?: Module,
  images = new Map<string, Promise<Blob>>(),
) {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  if (owner.gpu.api !== api) throw Error('Expected ' + api + ', got ' + owner.gpu.api)
  const manifest: Manifest = {
    format: 1,
    id: 'cellar',
    name: 'Cellar',
    languages: ['en'],
    start: 'play',
    size: [width, height],
    assets: [...images.keys()].map((id) => ({ id, kind: 'image', path: id + '.png' })),
    content: scene ? [{ kind: 'scene2D', id: scene.id, path: 'scene.json' }] : [],
  }
  let paint: (renderer: Renderer) => void
  const engine = createEngine().add(module2D({ shading: 'lit', pixelArt, ...(scene && { scene: scene.id }) }))
  if (lighting) engine.add(lightModule2D())
  if (director) engine.add(director)
  const { plan, content } = await engine.systems({ onDraw: [(renderer) => paint(renderer)] }).build({
    read: async (path) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : scene)),
  })
  const renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest,
    read: async (path) => images.get(path.slice(0, -4))!,
  })
  const simulation = createSimulation(plan, content, { players: 1, seed: 8 })
  const target = owner.renderTexture('inspection', { width, height, colour: 'rgba8unorm' })
  const live = started(renderer)
  function frame(draw: typeof paint) {
    paint = draw
    owner.renderer.setRenderTarget(target.target)
    try {
      drawFrame(simulation, renderer)
    } finally {
      owner.renderer.setRenderTarget(null)
    }
    return target.read()
  }
  return {
    frame,
    live,
    simulation,
    owner,
    renderer,
    [Symbol.dispose]() {
      target.destroy()
      simulation.destroy()
      renderer.destroy()
    },
  }
}

export async function motion(api: Api) {
  const width = 144,
    height = 192
  using game = await stage(api, width, height)
  const probes = [32, 64, 128]
  const previous = probes.map(() => 0)
  const maximum = probes.map(() => 0)
  const moved = probes.map(() => 0)
  let unchanged = 0,
    changedBytes = 0
  let last: Uint8Array | undefined
  let lastY = -1
  const samples = []
  for (let frame = 1; frame <= 600; frame++) {
    const y = 88 + Math.abs(32 - (frame % 64)) / 4
    // oxlint-disable-next-line no-await-in-loop -- compare consecutive presentations of the same stage
    const pixels = await game.frame((renderer) => {
      drawRect2D(renderer, 0, 0, width, height)
      drawLight2D(renderer, dark, { x: 0, y: 0 })
      drawLight2D(renderer, { ...torch, radius: 224 }, { x: 8, y })
      if (frame % 3) drawLight2D(renderer, { ...torch, id: 'outside' }, { x: -140, y: 12 })
      pillar(renderer, 24, 92, 4, 24)
    })
    if (frame === 60 || frame === 600) {
      const { textures, attributes, indexAttributes, uniformBuffers, readbackBuffers } = game.owner.renderer.info.memory
      samples.push({
        textures,
        buffers: attributes + indexAttributes + uniformBuffers + readbackBuffers,
        bytes: game.owner.bytes(),
      })
    }
    if (last && lastY === Math.round(y)) {
      unchanged++
      for (let index = 0; index < pixels.length; index++) if (pixels[index] !== last[index]) changedBytes++
    }
    last = pixels
    lastY = Math.round(y)
    for (const [index, radius] of probes.entries()) {
      let edge = 0
      while (edge < height && pixels[4 * (edge * width + 8 + radius)]! > 127) edge++
      if (!edge || edge === height) throw Error('Missing edge at ' + radius + ' on frame ' + frame)
      if (frame > 1) {
        const step = Math.abs(edge - previous[index]!)
        maximum[index] = Math.max(maximum[index]!, step)
        if (step) moved[index]!++
      }
      previous[index] = edge
    }
  }
  return { samples, maximum, moved, unchanged, changedBytes }
}
