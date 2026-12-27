import type { Renderer } from '@automataframework/core'
import { drawRect2D } from '../../src/index.ts'
import { drawLight2D, lightReport2D } from '../../src/light/index.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'
import { stage, pillar } from './radial-stage.ts'

type Paint = (x: number, y: number, width: number, height: number, colour: string) => void

function masonry(paint: Paint) {
  const stones = ['#928383', '#82787c', '#87797b', '#9c8c85', '#998783', '#827679']
  for (let row = 0; row < 16; row++) {
    const y = 20 + row * 20
    const wall = row < 2
    const across = wall ? 74 : 37
    const offset = row % 2 ? Math.floor(across / 2) : 0
    for (let left = 24 - offset, column = 0; left < 616; left += across, column++) {
      const x = Math.max(24, left)
      const width = Math.min(616, left + across) - x
      const grain = (column * 13 + row * 23 + column * row * 7) % 37
      paint(x, y, width - 1, 19, wall ? '#52495a' : '#756672')
      paint(x + 1, y, width - 3, wall ? 15 : 17, stones[grain % stones.length]!)
      paint(x + 2, y, width - 5, 2, wall ? '#c4aa97' : '#a5938d')
      paint(x + 1, y + 2, 2, 12, '#aa9487')
      paint(x + width - 4, y + 5, 2, 10, '#685c66')
      const mark = x + 4 + (grain % (width - 11))
      paint(mark, y + 4 + (grain % 9), 4 + (grain % 4), 2, '#786a74')
      paint(mark, y + 6 + (grain % 9), 3, 1, '#b19d90')
      if (grain % 5 === 0) {
        for (let step = 0; step < 5; step++) paint(x + 6 + step * 2, y + step * 3, 2, 4, '#5e505d')
      }
    }
  }
  for (const x of [8, 616]) {
    for (let y = 20; y < 340; y += 40) {
      paint(x, y, 16, 39, '#796873')
      paint(x + 2, y, 12, 2, '#b9a092')
      paint(x + 12, y + 2, 4, 37, '#52495a')
    }
  }
  for (const y of [8, 340]) {
    for (let x = 8; x < 632; x += 48) {
      paint(x, y, 47, 11, '#796873')
      paint(x + 2, y, 43, 2, '#b9a092')
      paint(x, y + 8, 47, 3, '#52495a')
    }
  }
}

function stoneColumn(paint: Paint, x: number, y: number) {
  paint(x, y, 26, 26, '#382d3c')
  paint(x + 1, y + 1, 24, 23, '#746171')
  paint(x + 2, y + 1, 22, 19, '#ac9289')
  paint(x + 2, y + 1, 22, 2, '#f1d9b5')
  paint(x + 2, y + 3, 2, 17, '#ceb294')
  paint(x + 5, y + 5, 16, 12, '#746171')
  paint(x + 6, y + 6, 14, 10, '#928383')
  for (const left of [x + 5, x + 12, x + 19]) paint(left, y + 20, 2, 4, '#584b5e')
}

function crate(paint: Paint, x: number, y: number) {
  paint(x, y, 22, 22, '#322536')
  for (let plank = 0; plank < 4; plank++) {
    const left = x + plank * 5 + 1
    paint(left, y + 1, 4, 20, plank % 2 ? '#bf7641' : '#a75338')
    paint(left + 1, y + 5, 1, 10, '#e39551')
  }
  for (let step = 0; step < 15; step++) {
    paint(x + 2 + step, y + 16 - step, 4, 4, '#633332')
    paint(x + 2 + step, y + 16 - step, 3, 2, '#dd8b47')
  }
  for (const top of [y + 1, y + 17]) {
    paint(x + 1, top, 20, 4, '#d48544')
    paint(x + 1, top, 20, 1, '#f8b55a')
    for (const left of [x + 2, x + 18]) paint(left, top + 1, 2, 2, '#423744')
  }
}

function flame(paint: Paint, x: number, y: number) {
  paint(x - 7, y + 8, 14, 4, '#352332')
  paint(x - 4, y + 6, 8, 4, '#9e4c2f')
  paint(x - 8, y + 3, 16, 4, '#382235')
  paint(x - 10, y + 2, 20, 2, '#c57846')
  paint(x - 6, y - 5, 12, 7, '#ff641f')
  paint(x - 4, y - 9, 8, 11, '#ff9a25')
  paint(x - 1, y - 14, 3, 6, '#ffb132')
  paint(x - 5, y - 15, 2, 3, '#ffca48')
  paint(x + 5, y - 10, 2, 3, '#ffcd74')
  paint(x - 3, y - 5, 6, 7, '#ffe476')
  paint(x - 1, y - 7, 3, 8, '#ffffff')
}

function cellar(renderer: Renderer) {
  const paint: Paint = (x, y, width, height, colour) => drawRect2D(renderer, x, y, width, height, colour)
  paint(0, 0, 640, 360, '#15121c')
  paint(8, 8, 624, 344, '#403748')
  masonry(paint)
  pillar(renderer, 8, 8, 624, 52, true)
  pillar(renderer, 8, 8, 16, 344, true)
  pillar(renderer, 616, 8, 16, 344, true)
  pillar(renderer, 8, 340, 624, 12, true)
  for (const [x, y] of [
    [176, 112],
    [414, 118],
  ] as const) {
    stoneColumn(paint, x, y)
    pillar(renderer, x, y, 26, 26, true)
  }
  crate(paint, 362, 262)
  pillar(renderer, 362, 262, 22, 22, true)
  const torch = { x: 300, y: 204 }
  flame(paint, torch.x, torch.y)
  drawLight2D(renderer, { id: 'dusk', type: 'ambient', colour: '#3a4370', intensity: 0.5 }, { x: 0, y: 0 })
  drawLight2D(
    renderer,
    { id: 'torch', type: 'point', colour: '#ffa452', intensity: 1.7, radius: 240, falloff: 'smooth', softness: 0 },
    torch,
  )
}

export async function cellarFrame(api: Api) {
  using game = await stage(api, 640, 360)
  const pixels = await game.frame(cellar)
  const viewport = document.createElement('meta')
  viewport.name = 'viewport'
  viewport.content = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1'
  document.head.append(viewport)
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels), 640, 360), 0, 0)
  canvas.style.imageRendering = 'pixelated'
  function fit() {
    const { clientWidth, clientHeight } = document.documentElement
    const available = Math.min(clientWidth / 640, clientHeight / 360)
    const scale = available >= 1 ? Math.floor(available) : available
    canvas.style.width = 640 * scale + 'px'
    canvas.style.height = 360 * scale + 'px'
  }
  document.body.style.cssText = 'display:grid;place-items:center;margin:0;height:100vh;background:#100e1a'
  document.body.append(canvas)
  window.addEventListener('resize', fit)
  fit()
  return {
    backend: game.owner.gpu.api,
    report: lightReport2D(game.renderer),
    centre: pixels[(300 + 204 * 640) * 4],
    shadow: pixels[(408 + 308 * 640) * 4],
    floor: pixels[(192 + 308 * 640) * 4],
  }
}
