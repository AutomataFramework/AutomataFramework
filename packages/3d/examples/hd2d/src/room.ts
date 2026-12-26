import { srgbToLinear, type Renderer } from '@automataframework/core'
import { drawBox3D, drawSprite3D } from '@automataframework/3d'

export const at = (x: number, y: number, z: number) => ({ x, y, z })
const books = ['#883938', '#ac6337', '#326e76', '#783d58', '#4c537a', '#327365', '#b39557'] as const
const walnut = '#4b2230'
const shadow = '#271e36'
const brass = '#ce8843'

export function library(renderer: Renderer, modern: boolean) {
  const box = blocks(renderer, modern)
  timber(box)
  moonlitWindow(box)
  for (const side of [-1, 1]) {
    for (const column of [1.45, 3.14, 4.83]) bookcase(box, side, column)
    lantern(box, side * 1.43, 2.05, -0.63)
    table(box, side)
  }
  ivy(box)
  rug(box)
  visitors(renderer, box)
}

type Block = ReturnType<typeof blocks>
function blocks(renderer: Renderer, modern: boolean) {
  return function box(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: string,
    shading: 'lit' | 'unlit' = 'lit',
  ) {
    // Box tints are linear in the physical look. The palette is in display bytes.
    if (modern && shading === 'lit')
      color = color.replace(/[a-f0-9]{2}/gi, (byte) =>
        Math.round(255 * srgbToLinear(parseInt(byte, 16) / 255))
          .toString(16)
          .padStart(2, '0'),
      )
    drawBox3D(renderer, { position3D: at(x, y, z), scale3D: at(width, height, depth), color, shading })
  }
}

function timber(box: Block) {
  box(0, 3.5, -1.97, 16, 10, 0.3, shadow)
  box(0, 3.78, -1.21, 14, 0.24, 0.73, walnut)
  box(0, 3.65, -0.84, 14, 0.048, 0.09, brass)
  box(0, 4.1, -1.23, 14, 0.42, 0.54, '#462636')
  for (const side of [-1, 1]) box(side * 1.44, 4.46, -1.2, 0.22, 1.64, 0.55, walnut)
  for (let index = 0; index < 20; index++) {
    const z = -1.72 + index * 0.36
    box(0, -0.065, z, 14, 0.12, 0.35, index % 3 === 0 ? '#7b423b' : '#633239')
    for (let seam = -2; seam < 3; seam++) box(2 * seam + (index % 3) * 0.65, 0, z, 0.016, 0.004, 0.35, shadow)
  }
}

function moonlitWindow(box: Block) {
  const bandHeight = 0.56
  for (let row = 0; row < 5; row++)
    box(
      0,
      1.03 + row * bandHeight,
      -1.77,
      3,
      bandHeight,
      0.05,
      ['#72ccdf', '#508cc5', '#3764a1', '#28397d', '#242660'][row]!,
      'unlit',
    )
  for (let star = 0; star < 27; star++)
    box(((star * 37) % 53) / 20 - 1.3, 1.62 + ((star * 71) % 45) / 23, -1.72, 0.024, 0.024, 0.02, '#adeafb', 'unlit')
  for (let row = -5; row <= 5; row++) {
    const span = Math.round(Math.sqrt(30 - row * row))
    box(0.43, 2.25 + 0.051 * row, -1.69, 0.102 * span, 0.052, 0.015, '#fff7c3', 'unlit')
  }
  for (let tower = -10; tower <= 10; tower++) {
    const top = 1.16 + ((tower * tower) % 7) * 0.085
    box(tower * 0.15, top / 2, -1.65, 0.151, top, 0.05, '#283963', 'unlit')
    box(tower * 0.15, top - 0.1, -1.61, 0.036, 0.05, 0.02, brass, 'unlit')
  }
  for (const x of [-1.38, -0.92, 0, 0.92, 1.38]) box(x, 2, -1.55, 0.065, 4, 0.12, walnut)
  for (const y of [0.93, 1.76, 2.67, 3.5]) box(0, y, -1.54, 3, 0.068, 0.1, walnut)
  box(0, 0.84, -1.5, 3, 0.14, 0.56, '#ba6540')
  box(0, 0.38, -1.5, 3, 0.8, 0.5, walnut)
}

function lantern(box: Block, x: number, y: number, z: number) {
  box(x, y, z, 0.22, 0.36, 0.22, '#ffd353', 'unlit')
  box(x, y, z + 0.11, 0.13, 0.31, 0.01, '#fff6ad', 'unlit')
  for (const sign of [-1, 1]) {
    box(x, y + sign * 0.2, z, 0.32, 0.06, 0.3, brass)
    box(x + sign * 0.11, y, z + 0.11, 0.028, 0.4, 0.035, shadow)
  }
  box(x, y + 0.26, z, 0.17, 0.09, 0.17, walnut)
  box(x, y + 1.26, z, 0.025, 2, 0.025, shadow)
}

function bookcase(box: Block, side: number, column: number) {
  const centre = side * (column + 0.85)
  box(column * side, 1.95, -1.21, 0.18, 4, 0.67, walnut)
  box(column * side, 1.95, -0.86, 0.055, 4, 0.04, '#bb6642')
  for (let row = 0; row < 6; row++) {
    const y = 0.18 + row * 0.6
    box(centre, y, -1.32, 1.6, 0.095, 0.74, '#783738')
    for (let book = 0; book < 10; book++) {
      const index = book + row * 17 + side * 13 + 20
      const height = 0.27 + 0.028 * ((index * index + book) % 8)
      const x = centre + (book - 4.5) * 0.15
      const z = -1.28 + (index % 3) * 0.028
      box(x, y + 0.05 + height / 2, z, 0.138, height, 0.33, books[(index * 3 + row) % 7]!)
      if (index % 3) box(x, y + 0.09 + height * 0.54, z + 0.17, 0.105, 0.026, 0.024, brass)
    }
  }
}

function table(box: Block, side: number) {
  const x = side * 2.38
  box(x, 0.66, 0.15, 1.34, 0.16, 0.86, '#824039')
  for (const leg of [-0.48, 0.48]) box(x + leg, 0.29, 0.32, 0.135, 0.58, 0.14, walnut)
  for (let book = 0; book < (side < 0 ? 2 : 4); book++) {
    box(x + side * 0.14, 0.79 + book * 0.11, 0.3, 0.63, 0.11, 0.42, books[book]!)
    box(x + side * 0.12, 0.79 + book * 0.11, 0.51, 0.55, 0.05, 0.02, '#ffd692')
  }
  if (side > 0) {
    for (let candle = 0; candle < 2; candle++) {
      const centre = x - 0.44 + candle * 0.145
      const height = 0.28 + candle * 0.17
      box(centre, 0.74 + height / 2, 0.2, 0.105, height, 0.105, '#ffe695')
      box(centre, 0.8 + height, 0.2, 0.055, 0.115, 0.055, '#ffdb59', 'unlit')
      box(centre, 0.78 + height, 0.24, 0.035, 0.066, 0.035, '#ffffe9', 'unlit')
    }
    return
  }
  box(x - side * 0.36, 0.91, 0.14, 0.32, 0.34, 0.28, '#258589')
  for (let leaf = -2; leaf < 3; leaf++) {
    const height = 0.38 - Math.abs(leaf) * 0.073
    box(x - side * 0.36 + leaf * 0.079, 1.06 + height / 2, 0.14, 0.077, height, 0.08, leaf % 2 ? '#38ad72' : '#82bc5c')
  }
}

function ivy(box: Block) {
  for (const [index, x] of [-2.24, -1.96, -1.83, 2.58, 2.41].entries()) {
    for (let leaf = 0; leaf < 6 + (index % 3) * 3; leaf++) {
      const y = 3.32 - leaf * 0.108
      const offset = leaf % 2 === 0 ? 1 : -1
      box(x, y, -0.79, 0.03, 0.14, 0.035, '#2c6059')
      box(x + offset * 0.05, y, -0.74, 0.115, 0.089, 0.064, leaf % 3 ? '#3b9883' : '#87b467')
    }
  }
}

function rug(box: Block) {
  for (const [level, color] of [shadow, brass, '#702536', brass, '#5d2338'].entries())
    box(0, 0.005 + level * 0.006, 0.48, 3.56 - level * 0.14, 0.012, 2.15 - level * 0.13, color)
  for (const side of [-1, 1])
    for (let stitch = -9; stitch <= 9; stitch++)
      box(stitch * 0.164, 0.036, 0.48 + side * 0.77, 0.084, 0.008, 0.039, brass)
}

function visitors(renderer: Renderer, box: Block) {
  const pixelsPerUnit = 18
  for (const [name, x, z, soleOffset] of [
    ['courier', -0.61, 0.55, 1.5],
    ['keeper', 0.61, 0.25, -0.5],
  ] as const) {
    box(x + soleOffset / pixelsPerUnit, 0.038, z - 0.04, 0.67, 0.006, 0.14, '#471e36')
    drawSprite3D(renderer, name, {
      position3D: at(x, 0.042, z),
      pivot: [0.5, 1],
      billboard: 'y',
      pixelsPerUnit,
      filter: 'nearest',
      shading: 'lit',
      castsShadow: true,
    })
  }
}
