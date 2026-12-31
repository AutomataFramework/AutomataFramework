import type { Renderer } from '@automataframework/core'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'
import {
  copyBackBuffer2D,
  drawGroup2D,
  drawOnPlane2D,
  drawRect2D,
  drawSprite2D,
  type Scene2D,
} from '../../src/index.ts'
import { waterShader2D } from '../../src/shaders.ts'
import { drawLight2D, drawOccluder2D, lightReport2D } from '../../src/light/index.ts'
import { addTexture } from '../../src/draw/sprites.ts'
import { box, dark, stage, torch } from './radial-stage.ts'

const width = 96
const at = (bytes: Uint8Array, x: number, y: number) => {
  const index = (y * width + x) * 4
  return Array.from(bytes.slice(index, index + 4))
}
export async function cards(api: Api) {
  using game = await stage(api, width, 64)
  game.live.textures.set('white', game.live.white)
  const water = game.live.cards.register(waterShader2D)
  game.live.shaders.set('water', () => ({ source: water, inputs: {} }))
  const glass = document.createElement('canvas')
  glass.width = glass.height = 1
  const brush = glass.getContext('2d')!
  brush.fillStyle = 'rgba(255,255,255,0.6)'
  brush.fillRect(0, 0, 1, 1)
  addTexture(game.renderer, 'glass', glass)
  function paint(renderer: Renderer) {
    drawRect2D(renderer, 0, 0, width, 64, '#806040')
    const options = { scale: 8, shading: 'unlit', colour: '#a0c0e0' } as const
    for (const [index, alpha] of [1, 0.3, 0.5, 0.6].entries())
      drawSprite2D(renderer, 'white', 8 * index, 0, { ...options, alpha })
    drawSprite2D(renderer, 'white', 32, 0, { ...options, shading: 'raw' })
    drawSprite2D(renderer, 'glass', 40, 0, { ...options, alpha: 0.6 })
    drawSprite2D(renderer, 'glass', 48, 0, { ...options, alpha: 0.6, cutout: 0.3 })
    drawSprite2D(renderer, 'glass', 56, 0, { ...options, alpha: 0.6, cutout: 0.4 })
    drawSprite2D(renderer, 'white', 64, 0, { ...options, scale: 24 })
    drawGroup2D(renderer, { margin: 2 }, () => {
      drawSprite2D(renderer, 'white', 64, 0, { ...options, alpha: 0.4 })
      drawSprite2D(renderer, 'white', 68, 0, { ...options, alpha: 0.4 })
    })
    drawSprite2D(renderer, 'white', 88, 0, { ...options, alpha: 0.5 })
    drawSprite2D(renderer, 'white', 88, 0, { ...options, alpha: 0.5 })
    copyBackBuffer2D(renderer)
    drawSprite2D(renderer, 'white', 0, 32, { scale: 32, shader: 'water' })
    drawSprite2D(renderer, 'white', 32, 32, { scale: 32, shader: 'water', shading: 'unlit' })
  }
  const draw = (intensity: number) =>
    game.frame((renderer) => {
      paint(renderer)
      drawLight2D(renderer, { ...dark, colour: '#ffffff', intensity }, { x: 0, y: 0 })
    })
  const full = await draw(1)
  const dim = await draw(0.25)
  const bright = await draw(2)
  const samples = (bytes: Uint8Array) => [4, 12, 20, 28, 36, 44, 52, 60, 65, 69, 80, 92].map((x) => at(bytes, x, 4))
  return { full: samples(full), dim: samples(dim), bright: samples(bright), water: [at(dim, 12, 48), at(dim, 44, 48)] }
}

const layer = { haze: 0, castsShadow: false, receivesLight: true }
const room: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'cellar',
  objects: [],
  planes: [
    { ...layer, id: 'far', parallax: 0.5 },
    { ...layer, id: 'near', parallax: 1 },
    { ...layer, id: 'front', parallax: 2, receivesLight: false },
  ],
}
const position2D = { x: 16, y: 32 }
const wall = { x: 32, y: 0 }
const occluder = { polygon: box(4, 64) }

function roomCards(renderer: Renderer) {
  drawOnPlane2D(renderer, 'near', () => drawRect2D(renderer, 0, 32, width, 32))
  drawOnPlane2D(renderer, 'front', () => drawRect2D(renderer, 80, 0, 16, 64, '#604020'))
  drawOnPlane2D(renderer, 'far', () => drawRect2D(renderer, 0, 0, width, 64))
}

const planeSamples = (bytes: Uint8Array) =>
  [at(bytes, 28, 36), at(bytes, 64, 36), at(bytes, 64, 28), at(bytes, 88, 28)].map((pixel) => pixel[0])

export async function reach(api: Api) {
  const scene: Scene2D = {
    ...room,
    objects: [
      { id: 'sky', components: { light2D: dark } },
      { id: 'light', position2D, plane: 'near', components: { light2D: torch } },
      { id: 'stone', position2D: wall, plane: 'near', components: { occluder2D: occluder } },
    ],
  }
  using loaded = await stage(api, width, 64, true, true, scene)
  using game = await stage(api, width, 64, true, true, room)
  const file = await loaded.frame(roomCards)
  const draw = (range: 'plane' | 'scene') =>
    game.frame((renderer) => {
      roomCards(renderer)
      drawLight2D(renderer, dark, position2D)
      drawOnPlane2D(renderer, 'near', () => {
        drawLight2D(renderer, { ...torch, reach: range }, position2D)
        drawOccluder2D(renderer, occluder, wall)
      })
      drawOnPlane2D(renderer, 'far', () => drawOccluder2D(renderer, occluder, { x: 24, y: 0 }))
    })
  const plane = await draw('plane')
  const all = await draw('scene')
  return {
    same: file.every((value, index) => value === plane[index]),
    plane: planeSamples(plane),
    scene: planeSamples(all),
    report: lightReport2D(game.renderer),
  }
}
