import {
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  type Manifest,
  type Renderer,
} from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { module2D, drawSprite2D, drawOnPlane2D, type Scene2D } from '@automataframework/2d'
import { lightModule2D, drawLight2D, drawGroundShadow2D, lightReport2D } from '@automataframework/2d/light'
import { module3D, render } from '@automataframework/3d'
import { createLook, vintage as vintagePreset, modern as modernPreset } from '@automataframework/3d/look'

import { dark, pillar, stage } from '../../packages/2d/tests/lib/radial-stage.ts'
import { picture } from '../../examples/cellar/art.ts'

const plane = { castsShadow: true, receivesLight: true, haze: 0 }
const room: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'cellar',
  planes: [
    { ...plane, id: 'wall', parallax: 0.5, depth: -0.125 },
    { ...plane, id: 'floor', parallax: 1, depth: 0 },
  ],
  objects: [
    {
      id: 'native',
      components: {
        light3D: {
          id: 'native',
          type: 'point',
          colour: '#ffffff',
          lumens: 100,
          range: 1,
          position3D: { x: 100, y: 100, z: 1 },
        },
      },
    },
  ],
}
const manifest: Manifest = {
  format: 1,
  id: 'cellar',
  name: 'Cellar',
  languages: ['en'],
  start: 'play',
  size: [96, 96],
  assets: [{ id: 'tile', kind: 'image', path: 'tile.png' }],
  content: [{ kind: 'scene2D', id: 'cellar', path: 'room.json' }],
}
const file = (path: string) => JSON.stringify(path === 'automata.json' ? manifest : room)
const lamp = { id: 'torch', type: 'point', radius: 64, height: 12, intensity: 2, colour: '#ffffff' } as const
const at = { x: 24, y: 48 }
const floor = (renderer: Renderer) =>
  drawSprite2D(renderer, 'tile', 0, 0, { scale: 96, cutout: 0.5, shading: 'lit', order: -1 })
const post = (renderer: Renderer) => pillar(renderer, 40, 42, 4, 12)
const red = (pixels: Uint8Array, x: number, y: number) => pixels[(y * 96 + x) * 4]!
function edge(clear: Uint8Array, blocked: Uint8Array) {
  return (
    Array.from({ length: 25 }, (_, index) => index + 24).find((y) => red(clear, 56, y) - red(blocked, 56, y) > 2) ?? -1
  )
}

export const vintage = (api: 'webgpu' | 'webgl2') => cellar(api, 'vintage')
export const modern = (api: 'webgpu' | 'webgl2') => cellar(api, 'modern')
async function cellar(api: 'webgpu' | 'webgl2', name: 'vintage' | 'modern') {
  const tile = picture(1, 1, () => 0x686868)
  using baseline = await stage(api, 96, 96, true, true, undefined, undefined, new Map([['tile', tile]]))
  const standalone = (castsShadow: boolean) =>
    baseline.frame((renderer) => {
      floor(renderer)
      drawLight2D(renderer, dark, at)
      drawLight2D(renderer, { ...lamp, castsShadow }, at)
      post(renderer)
    })
  const reference = edge(await standalone(false), await standalone(true))
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  let mode = 'empty'
  function draw(renderer: Renderer) {
    if (mode.startsWith('wall')) drawOnPlane2D(renderer, 'wall', () => floor(renderer))
    else floor(renderer)
    if (mode === 'empty') return
    if (mode === 'ambient') {
      drawLight2D(renderer, { ...dark, colour: '#ffffff', intensity: 4 }, at)
      drawLight2D(renderer, { id: 'sun', type: 'sun', direction: 90, elevation: 45, colour: '#ffffff' }, at)
      return
    }
    if (mode === 'cap') {
      for (const intensity of [1, 6, 4, 5, 2, 3])
        drawLight2D(renderer, { ...lamp, id: 'light-' + intensity, intensity }, at)
      return
    }
    if (mode === 'beam') {
      drawLight2D(
        renderer,
        { ...lamp, type: 'spot', direction: -90, innerAngle: 60, outerAngle: 90 },
        { ...at, rotation: Math.PI / 2 },
      )
      return
    }
    drawLight2D(
      renderer,
      { ...lamp, castsShadow: mode !== 'clear', reach: mode === 'wall-scene' ? 'scene' : 'plane' },
      at,
    )
    post(renderer)
    if (mode === 'actor' || mode === 'ground' || mode === 'overlap') {
      const actor = { x: 30, y: 40, scale: 8 }
      if (mode !== 'actor')
        for (const opacity of mode === 'overlap' ? [0.25, 0.65] : [0.65])
          drawGroundShadow2D(renderer, 'tile', actor, { opacity })
      drawSprite2D(renderer, 'tile', actor, { cutout: 0.5, castsShadow: mode !== 'actor' })
    }
  }
  const { plan, content } = await createEngine()
    .add(
      module2D({ scene: 'cellar', pixelsPerUnit: 32, pixelArt: true }),
      module3D({ looks: [createLook(vintagePreset), createLook(modernPreset)] }),
      lightModule2D(),
    )
    .systems({ onDraw: [draw] })
    .build({
      read: async (path) => new TextEncoder().encode(file(path)),
    })
  using renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest,
    read: async (path) => (path === 'tile.png' ? tile : new Blob([file(path)])),
  })
  using simulation = createSimulation(plan, content, { seed: 8, players: 1 })
  const look = renderer.shared(render)
  look.look(name)
  look.quality(1)
  const frame = async (next: string) => {
    mode = next
    drawFrame(simulation, renderer)
    return (await look.readScreen3D()).slice()
  }
  const variants = () =>
    owner.programs
      .seen()
      .filter((entry) => entry.choice?.features?.includes('RADIAL'))
      .map((entry) => entry.source)
  const empty = await frame('empty')
  const before = variants()
  const ambient = await frame('ambient')
  const clear = await frame('clear')
  const blocked = await frame('blocked')
  const wall = await frame('wall')
  const reached = await frame('wall-scene')
  const actor = await frame('actor')
  const ground = await frame('ground')
  const overlap = await frame('overlap')
  const beam = await frame('beam')
  const spot = lightReport2D(renderer)
  await frame('cap')
  return {
    api: look.rendererName3D(),
    before,
    after: variants(),
    reference,
    edge: edge(clear, blocked),
    centre: [empty, ambient, blocked, clear, beam].map((pixels) => red(pixels, 56, 48)),
    outside: [empty, clear, beam].map((pixels) => red(pixels, 89, 48)),
    wall: [wall, reached].map((pixels) => red(pixels, 56, 48)),
    actor: [actor, ground, overlap].map((pixels) => red(pixels, 34, 47)),
    contact: [blocked, ground, overlap].map((pixels) => red(pixels, 38, 48)),
    behind: [blocked, ground].map((pixels) => red(pixels, 42, 48)),
    spot,
    report: lightReport2D(renderer),
  }
}
