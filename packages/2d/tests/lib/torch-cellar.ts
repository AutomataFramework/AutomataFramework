import type { Renderer } from '@automataframework/core'
import { drawRect2D } from '../../src/index.ts'
import { drawLight2D, lightReport2D } from '../../src/light/index.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'
import { stage, pillar } from './radial-stage.ts'

type Paint = (x: number, y: number, width: number, height: number, colour: string) => void

function masonry(paint: Paint) {
  const stones = ['#928383', '#82787c', '#87797b', '#9c8c85', '#998783', '#827679']
  for (let row = 0; row < 15; row++) {
    const y = row * 24
    const wall = row < 4 || row === 14
    const across = wall ? 64 : 48
    for (let column = 0; column < 15; column++) {
      const x = column * across - ((row % 2) * across) / 2
      const grain = (column * 13 + row * 23 + column * row * 7) % 37
      paint(x, y, across - 2, 22, wall ? '#52495a' : '#756672')
      paint(x + 1, y, across - 4, wall ? 17 : 20, stones[grain % stones.length]!)
      paint(x + 2, y, across - 5, 2, wall ? '#c4aa97' : '#a5938d')
      paint(x + 1, y + 2, 2, 13, '#aa9487')
      paint(x + across - 4, y + 5, 2, 13, '#685c66')
      paint(x + 4 + grain, y + 4 + (grain % 11), 4 + (grain % 4), 2, '#786a74')
      paint(x + 4 + grain, y + 6 + (grain % 11), 3, 1, '#b19d90')
      if (grain % 5 === 0) {
        for (let step = 0; step < 5; step++) paint(x + 12 + step * 2, y + step * 3, 2, 4, '#5e505d')
      }
    }
  }
  for (const y of [0, 85, 336]) {
    paint(0, y, 640, 12, '#322b40')
    for (let x = 0; x < 640; x += 80) {
      paint(x, y, 78, 7, '#796873')
      paint(x + 2, y, 74, 2, '#b9a092')
    }
  }
}

function stoneColumn(paint: Paint, x: number, y: number) {
  function stone(offset: number, width: number, height: number) {
    const left = x - width / 2
    paint(left, y + offset, width, height, '#382d3c')
    paint(left + 2, y + offset + 2, width - 4, height - 5, '#746171')
    paint(left + 4, y + offset + 2, width - 10, height - 6, '#ac9289')
    paint(left + 6, y + offset + 2, 6, height - 6, '#ceb294')
    paint(left + 2, y + offset, width - 4, 3, '#e3c099')
    paint(left + width - 10, y + offset + 4, 4, height - 8, '#584b5e')
  }
  stone(24, 56, 18)
  stone(15, 48, 14)
  for (let i = 0; i < 3; i++) stone(-36 + 17 * i, 38, 17)
  stone(-42, 46, 10)
  stone(-52, 56, 14)
  paint(x - 23, y - 50, 46, 5, '#f1d9b5')
}

function crate(paint: Paint, x: number, y: number) {
  paint(x, y, 60, 54, '#322536')
  for (let plank = 0; plank < 6; plank++) {
    const left = x + plank * 9 + 3
    paint(left, y + 2, 8, 49, plank % 2 ? '#bf7641' : '#a75338')
    paint(left + 1, y + 8, 1, 26, '#e39551')
    paint(left + 4, y + 17, 2, 10, '#774037')
  }
  for (let i = 0; i < 20; i++) {
    paint(x + 7 + 2 * i, y + 41 - 2 * i, 8, 6, '#633332')
    paint(x + 7 + 2 * i, y + 40 - 2 * i, 8, 4, '#dd8b47')
  }
  for (const top of [y + 2, y + 45]) {
    paint(x + 2, top, 56, 6, '#d48544')
    paint(x + 2, top, 56, 2, '#f8b55a')
    for (const left of [x + 4, x + 50]) {
      paint(left, top, 6, 6, '#423744')
      paint(left + 2, top + 1, 2, 2, '#d5baa1')
    }
  }
}

function flame(paint: Paint, x: number, y: number) {
  paint(x - 9, y + 9, 18, 28, '#352332')
  paint(x - 3, y + 9, 6, 24, '#9e4c2f')
  paint(x - 12, y + 6, 24, 6, '#382235')
  paint(x - 10, y + 6, 20, 2, '#c57846')
  paint(x - 9, y - 8, 18, 14, '#ff641f')
  paint(x - 5, y - 16, 10, 20, '#ff9a25')
  paint(x - 1, y - 23, 4, 9, '#ffb132')
  paint(x - 7, y - 26, 2, 4, '#ffca48')
  paint(x + 8, y - 16, 2, 5, '#ffcd74')
  paint(x - 5, y - 7, 10, 12, '#ffe476')
  paint(x - 2, y - 11, 4, 14, '#ffffff')
}

function cellar(renderer: Renderer) {
  const paint: Paint = (x, y, width, height, colour) => drawRect2D(renderer, x, y, width, height, colour)
  paint(0, 0, 640, 360, '#403748')
  masonry(paint)
  for (const x of [196, 430]) {
    stoneColumn(paint, x, 180)
    pillar(renderer, x - 28, 174, 56, 48, true)
  }
  crate(paint, 302, 234)
  pillar(renderer, 302, 234, 60, 54, true)
  flame(paint, 306, 118)
  drawLight2D(renderer, { id: 'dusk', type: 'ambient', colour: '#3d456a' }, { x: 0, y: 0 })
  drawLight2D(
    renderer,
    { id: 'torch', type: 'point', colour: '#ffac55', intensity: 1.55, radius: 304 },
    { x: 306, y: 118 },
  )
}

export async function cellarFrame(api: Api) {
  using game = await stage(api, 640, 360)
  const pixels = await game.frame(cellar)
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels), 640, 360), 0, 0)
  canvas.style.cssText = 'width:min(100vw,177.77778vh);image-rendering:pixelated'
  document.body.style.cssText = 'display:grid;place-items:center;margin:0;height:100vh;background:#100e1a'
  document.body.append(canvas)
  return {
    report: lightReport2D(game.renderer),
    centre: pixels[(306 + 118 * 640) * 4],
    shadow: pixels[(336 + 306 * 640) * 4],
    floor: pixels[(280 + 306 * 640) * 4],
  }
}
