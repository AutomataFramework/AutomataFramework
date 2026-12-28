import type { Renderer } from '@automataframework/core'
import { drawOnPlane2D, drawSprite2D, type Scene2D } from '@automataframework/2d'
import { drawGroundShadow2D, drawLight2D, drawOccluder2D, type Light2D } from '@automataframework/2d/light'
import { picture as surface } from '../cellar/art.ts'
import { rooms } from '../cellar/stage.ts'
import { artwork } from '../yard/art.ts'

export const palette = {
  format: 1,
  kind: 'palette',
  id: 'dusk',
  colours: [
    '#100f22',
    '#21213b',
    '#343454',
    '#454663',
    '#49696e',
    '#779493',
    '#86cec1',
    '#c2f4ce',
    '#663754',
    '#a25550',
    '#db643e',
    '#ad795c',
    '#db9d62',
    '#ffc078',
    '#ffdf86',
    '#fff8df',
  ],
}

export function images() {
  const art = artwork()
  art.set(
    'slate',
    surface(640, 360, (x, y) => {
      const across = (x + Math.floor(y / 20) * 16) % 32
      if (across < 2 || y % 20 < 2) return (Math.floor(x / 24) + Math.floor(y / 20)) % 2 ? 0x292a46 : 0x454663
      if (y % 20 === 2) return 0x91b1ba
      return (Math.floor(x / 32) + Math.floor(y / 20)) % 2 ? 0x688292 : 0x526079
    }),
  )
  return art
}

export const room: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'court',
  objects: [],
  planes: ['masonry', 'court', 'flames'].map((id, index) => ({
    id,
    parallax: (index + 1) / 2,
    haze: 0,
    castsShadow: false,
    receivesLight: index === 1,
  })),
  filters: [{ id: 'ink', name: 'paletteSnap', settings: { palette: palette.id }, on: true }],
}

export const polygon = [
  { x: 0, y: 0 },
  { x: 16, y: 0 },
  { x: 16, y: 13 },
  { x: 0, y: 13 },
]

export function layout(stress: boolean, portraitHeight = 0) {
  // Turn the grid down the long axis in portrait, keeping the sprites upright.
  const scale = portraitHeight ? Math.min(2, portraitHeight / 600) : 1
  const place = (x: number, y: number) =>
    portraitHeight
      ? { x: Math.round((y * 640) / 360), y: Math.round(180 + ((x - 320) * portraitHeight) / 640), scale }
      : { x, y, scale }
  const lamps = Array.from({ length: stress ? 16 : 8 }, (_, index) => {
    const at = place(80 + 160 * (index % 4) + (index >= 8 ? 44 : 0), index % 8 < 4 ? 90 : 270)
    const source = {
      id: 'lamp-' + index,
      colour: index % 3 ? '#ffb65e' : '#80e8ff',
      radius: 128 * scale,
      intensity: 1.2,
      castsShadow: index < 8,
      softness: index < (stress ? 4 : 2) ? 8 : 0,
    }
    const light: Light2D =
      !stress && index >= 6
        ? { ...source, type: 'spot', direction: 230, innerAngle: 55, outerAngle: 95 }
        : { ...source, type: 'point' }
    return { at, light }
  })
  const posts = Array.from({ length: stress ? 64 : 16 }, (_, index) =>
    place(32 + 80 * (index % 8), 20 + (stress ? 44 : 264) * Math.floor(index / 8)),
  )
  const figures = Array.from({ length: stress ? 64 : 12 }, (_, index) => ({
    picture: index === 0 ? 'wanderer' : 'cat',
    at: place(43 + 80 * (index % 8), 35 + 44 * Math.floor(index / 8)),
  }))
  return { lamps, posts, figures }
}

export function court(stress: boolean, start: () => void, portraitHeight = 0) {
  const { lamps, posts, figures } = layout(stress, portraitHeight)
  return (renderer: Renderer) => {
    drawOnPlane2D(renderer, 'masonry', () => drawSprite2D(renderer, 'slate', 0, 0))
    for (const { x, y } of rooms(renderer, 360)) drawSprite2D(renderer, 'slate', x, y, { order: -1 })
    drawOnPlane2D(renderer, 'flames', () => {
      for (const { at } of lamps) drawSprite2D(renderer, 'lantern', at, { pivot: [0.5, 0.5] })
    })
    for (const post of posts) drawSprite2D(renderer, 'barrel', post, { order: 1 })
    start()
    drawLight2D(renderer, { type: 'ambient', id: 'sky', colour: '#a7baff', intensity: 0.56 }, { x: 0, y: 0 })
    if (!stress)
      drawLight2D(
        renderer,
        { type: 'sun', id: 'moon', colour: '#526079', direction: 45, elevation: 35, intensity: 0.4 },
        { x: 0, y: 0 },
      )
    for (const { light, at } of lamps) drawLight2D(renderer, light, at)
    for (const at of posts) drawOccluder2D(renderer, { polygon }, at)
    // The first shadow opens one slot below the figures. Each later sprite matches a projection by picture and position.
    for (const { picture, at } of figures) drawGroundShadow2D(renderer, picture, at)
    for (const { picture, at } of figures) drawSprite2D(renderer, picture, at, { order: 2 })
  }
}
