import { clear2D, drawRect2D, drawSprite2D, view2D } from '@automataframework/2d'
import { type Renderer, clamp, gameTick, position2D, sine } from '@automataframework/core'
import { type Look, detective } from '../things.ts'
import { midnight } from '../evening.ts'
import { blocks, cell, centre, lamps, quayRow, world } from '../town.ts'
import { lightTown } from './light.ts'

const foot = [0.5, 1] as const
const middle = [0.5, 0.5] as const
const half = world.width / 2
/** Ticks of play, smooth between them. */
const clock = (simulation: Look, renderer: Renderer) => gameTick(simulation) + renderer.tickProgress

/** The town, and what lies past its edges on a tall or a wide screen: sky to the north, woods, and the sea. */
function drawGround(simulation: Look, renderer: Renderer) {
  clear2D(renderer, '#231b46')
  const { left, top, right, bottom } = view2D(renderer)
  if (top < 0)
    for (let x = Math.floor(left / 256) * 256; x < right; x += 256) drawSprite2D(renderer, 'sky-picture', x, -176)
  for (let y = Math.floor(Math.max(0, top) / 64) * 64; y < bottom; y += 64)
    for (let x = Math.floor(left / 64) * 64; x < right; x += 64) {
      if (x >= 0 && x < world.width && y < world.height) continue
      drawSprite2D(renderer, x >= half && y >= quayRow * cell ? 'sea' : 'woods', x, y)
    }
  if (left < half) drawSprite2D(renderer, 'market-picture', 0, 0)
  if (right > half) drawSprite2D(renderer, 'docks-picture', half, 0)
}

/** Light on the water, the ferry at its pier, the fountain and the smoke from the chimneys. */
function drawLiveliness(simulation: Look, renderer: Renderer) {
  const now = clock(simulation, renderer)
  for (let index = 0; index < 90; index += 1) {
    const x = half + 32 + ((index * 97) % 470)
    const y = quayRow * cell + 22 + ((index * 53) % 196)
    if (x > 700 && x < 756 && y < 500) continue
    const shine = sine(now / 40 + index * 1.7)
    if (shine > 0.35)
      drawRect2D(renderer, x + sine(now / 90 + index) * 5, y, 3 + shine * 7, 1, index % 3 ? '#7fb8d655' : '#ffe0a877')
  }
  const { game } = simulation
  const away = game.time >= midnight && game.lostAt ? ((now - game.lostAt) / 9) ** 1.4 : 0
  drawSprite2D(renderer, 'ferry-picture', 812 + away, 478 + sine(now / 50) * 1.6, { pivot: foot, scale: 0.9 })
  for (const index of [0, 1, 2, 3, 4, 5]) {
    const share = (now / 34 + index / 6) % 1
    const side = index % 2 ? 1 : -1
    drawRect2D(renderer, 255 + side * share * 15, 266 + share * share * 22 - share * 8, 2, 2, '#bfe9f4aa')
  }
  for (const [chimney, x, y] of [
    [0, 443, 46],
    [1, 123, 318],
    [2, 459, 334],
  ] as const)
    for (let puff = 0; puff < 4; puff += 1) {
      const share = (now / 170 + puff / 4 + chimney * 0.3) % 1
      drawSprite2D(renderer, 'glow', x + sine(share * 5 + chimney) * 5 + share * 8, y - share * 34, {
        pivot: middle,
        scale: 0.14 + share * 0.3,
        alpha: 0.34 * (1 - share),
        colour: '#d8cce8',
      })
    }
}

const ways = { down: 0, up: 3, side: 6 }
type Actor = { moving: boolean; facing: { way: keyof typeof ways; left: boolean } }
const frameOf = ({ moving, facing }: Actor, stride: number) =>
  ways[facing.way] + (moving ? 1 + (Math.floor(stride) % 2) : 0)

/** People, lamps and trees, from the back to the front. */
function drawStanding(simulation: Look, renderer: Renderer) {
  const { game } = simulation
  const now = clock(simulation, renderer)
  const standing: { y: number; draw: () => void }[] = []
  function person(name: string, x: number, y: number, actor: Actor, stride: number) {
    standing.push({
      y,
      draw() {
        drawSprite2D(renderer, 'glow', x, y + 1, { pivot: middle, scale: 0.28, alpha: 0.42, colour: '#120c22' })
        drawSprite2D(renderer, `${name}-sheet`, Math.round(x), Math.round(y) + 3, {
          pivot: foot,
          frame: frameOf(actor, stride),
          flipX: actor.facing.left && actor.facing.way === 'side',
        })
      },
    })
  }
  for (const [name, one] of Object.entries(game.people)) person(name, one.position2D.x, one.position2D.y, one, now / 9)
  for (const entity of simulation.query(detective, position2D)) {
    const own = entity.get(detective)!
    const { x, y } = entity.get(position2D)!
    person('wren', x, y, own, own.stride / 8)
  }
  for (const { id, column, row } of lamps) {
    const { x, y } = centre(column, row)
    const lit = game.lamps.includes(id)
    standing.push({
      y: y + 4,
      draw() {
        drawSprite2D(renderer, 'lamp-sheet', x, y + 7, {
          pivot: foot,
          frame: lit ? 1 + (Math.floor(now / 11 + column) % 2) : 0,
        })
        if (lit)
          drawSprite2D(renderer, 'glow', x, y - 28, { pivot: middle, scale: 0.9, alpha: 0.38, colour: '#ffcf7a' })
      },
    })
  }
  for (const { kind, column, row } of blocks) {
    if (kind !== 'tree') continue
    const { x, y } = centre(column, row)
    standing.push({ y: y + 6, draw: () => drawSprite2D(renderer, 'tree-picture', x, y + 8, { pivot: foot }) })
  }
  for (const { draw } of standing.toSorted((one, two) => one.y - two.y)) draw()
}

/** The chime back in its tower, swinging, with a ring of light for each stroke. */
function drawChime(simulation: Look, renderer: Renderer) {
  const { rungAt } = simulation.game
  if (!rungAt) return
  const now = clock(simulation, renderer) - rungAt
  drawSprite2D(renderer, 'item-chime', 256, 82, {
    pivot: middle,
    rotation: sine(now / 9) * 0.35 * clamp(1 - now / 400),
  })
  for (const beat of [0, 50, 100, 150]) {
    const share = clamp((now - beat) / 90)
    if (share > 0 && share < 1)
      drawSprite2D(renderer, 'glow', 256, 82, {
        pivot: middle,
        scale: 1 + share * 7,
        alpha: 0.4 * (1 - share),
        colour: '#ffd98a',
      })
  }
}

export const drawing = [lightTown, drawGround, drawLiveliness, drawStanding, drawChime]
