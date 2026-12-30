import { clear2D, drawCircle2D, drawRect2D, drawText2D, view2D } from '@automataframework/2d'
import { type Renderer, type SimulationView, clamp, gameTick, position2D, sine } from '@automataframework/core'
import { type Floe, across, edge, ice, penguin, radiusOf, tile, water } from './state.ts'
import { windUp } from './penguins.ts'

type Look = SimulationView<Floe>
const clock = (simulation: Look, renderer: Renderer) => gameTick(simulation) + renderer.tickProgress
/** The players' colours come from the page, which the rules and their tests run without. */
export type Colours = () => readonly string[]
const thick = 9

function drawSea(simulation: Look, renderer: Renderer) {
  const { left, top, right, bottom } = view2D(renderer)
  const now = clock(simulation, renderer)
  clear2D(renderer, '#0d2b45')
  for (const [size, colour] of [
    [150, '#103552'],
    [128, '#14405f'],
    [112, '#1a4e6e'],
  ] as const)
    drawCircle2D(renderer, 120, 126, size + 2 * sine(now / 50 + size), colour)
  for (let row = 0, y = Math.floor(top / 22) * 22; y < bottom; y += 22, row += 1)
    for (let x = Math.floor(left / 66) * 66; x < right; x += 66) {
      const lap = sine(now / 45 + x * 0.05 + y * 0.09)
      drawRect2D(renderer, x + (row % 2) * 33 + lap * 5, y, 9 + lap * 4, 1, '#3f7f9a88')
    }
}

function drawIce(simulation: Look, renderer: Renderer) {
  const { tiles } = simulation.game
  const now = clock(simulation, renderer)
  const each = (paint: (x: number, y: number, due: number, index: number) => void) => {
    for (const [index, due] of tiles.entries())
      if (due !== water) paint(edge + (index % across) * tile, edge + Math.floor(index / across) * tile, due, index)
  }
  const shake = (due: number, index: number) => (due > ice ? sine(now * 0.9 + index) * 0.8 : 0)
  each((x, y) => drawRect2D(renderer, x - 2, y + thick - 1, tile + 4, tile + 4, '#0a223866'))
  each((x, y, due, index) => drawRect2D(renderer, x + shake(due, index), y + thick, tile, tile, '#5fa9c4'))
  each((x, y, due, index) => {
    const at = x + shake(due, index)
    if (due === ice) {
      drawRect2D(renderer, at, y, tile, tile, index % 2 ? '#e3f4f7' : '#d5edf2')
      if (index % 5 === 0) drawRect2D(renderer, at + 4, y + 5, 7, 1, '#ffffff')
      return
    }
    const left = clamp((due - now) / 75)
    drawRect2D(renderer, at, y + (1 - left) * 4, tile, tile, left < 0.35 ? '#8cc4d6' : '#aed8e4')
    for (const [dx, dy, wide, tall] of cracks)
      drawRect2D(renderer, at + dx, y + dy + (1 - left) * 4, wide, tall, '#2d6b88')
  })
}
const cracks = [
  [3, 9, 6, 1],
  [8, 5, 1, 5],
  [9, 9, 1, 6],
  [10, 12, 6, 1],
  [9, 4, 5, 1],
] as const

function drawFish({ game, ...simulation }: Look, renderer: Renderer) {
  if (!game.fish) return
  const { x } = game.fish
  const y = game.fish.y + sine(clock(simulation as Look, renderer) / 9) * 1.5
  drawCircle2D(renderer, x, game.fish.y + 6, 5, '#5fa9c455')
  drawCircle2D(renderer, x, y, 4.5, '#ff8f5a')
  drawCircle2D(renderer, x + 3, y, 3.5, '#ff8f5a')
  drawRect2D(renderer, x - 8, y - 3, 3, 6, '#ff8f5a')
  drawRect2D(renderer, x + 4, y - 1.5, 1.5, 1.5, '#1c2433')
}

const drawPenguins = (colours: Colours) => (simulation: Look, renderer: Renderer) => {
  const now = clock(simulation, renderer)
  for (const entity of simulation.query(penguin, position2D)) {
    const own = entity.get(penguin)!
    const { x, y } = entity.get(position2D)!
    const colour = colours()[own.place] ?? '#ffffff'
    if (own.wetAt) {
      const age = now - own.wetAt
      for (const lag of [0, 9, 18])
        if (age > lag && age - lag < 40) {
          const size = 6 + (age - lag) * 0.6
          drawCircle2D(renderer, x, y + 4, size, lag % 2 ? '#1a4e6e' : '#8fd3e6aa')
        }
      if (age < 40) continue
      drawCircle2D(renderer, x, y + 5 + sine(now / 14) * 1.5, 6, '#22304a')
      drawCircle2D(renderer, x, y + 5 + sine(now / 14) * 1.5, 3, colour)
      continue
    }
    const size = radiusOf(own.fish)
    const { facing } = own
    const sliding = now < own.slideUntil
    const wound = own.charge / windUp
    const wobble = own.charge ? sine(now * 1.4) * wound * 1.2 : now < own.dizzyUntil ? sine(now) * 1.5 : 0
    const at = { x: x - facing.x * wound * 4 + wobble, y: y - facing.y * wound * 4 - (sliding ? 0 : 3) }
    drawCircle2D(renderer, x, y + size * 0.55, size * 0.95, '#4f93ad77')
    if (sliding)
      for (const back of [16, 11, 6])
        drawCircle2D(renderer, at.x - facing.x * back, at.y - facing.y * back, size * (1 - back / 26), '#22304a')
    for (const side of [-1, 1])
      drawCircle2D(
        renderer,
        at.x - facing.y * side * size * 0.85,
        at.y + facing.x * side * size * 0.85,
        size * 0.38,
        '#18233a',
      )
    drawCircle2D(renderer, at, size, '#22304a')
    drawCircle2D(renderer, at.x + facing.x * size * 0.28, at.y + facing.y * size * 0.28, size * 0.66, '#fff8ea')
    drawCircle2D(renderer, at.x - facing.x * size * 0.3, at.y - facing.y * size * 0.3, size * 0.62, colour)
    drawCircle2D(renderer, at.x - facing.x * size * 0.42, at.y - facing.y * size * 0.42, size * 0.46, '#22304a')
    for (const side of [-1, 1]) {
      const eye = {
        x: at.x + facing.x * size * 0.42 - facing.y * side * size * 0.32,
        y: at.y + facing.y * size * 0.42 + facing.x * side * size * 0.32,
      }
      drawCircle2D(renderer, eye, 1.4, '#1c2433')
    }
    drawCircle2D(renderer, at.x + facing.x * size * 0.92, at.y + facing.y * size * 0.92, size * 0.26, '#ffb03a')
    if (own.charge)
      for (let dot = 1; dot <= 5; dot += 1)
        if (wound >= dot / 6) {
          const far = size + 4 + dot * 6
          drawCircle2D(
            renderer,
            x + facing.x * far,
            y + facing.y * far,
            1.2 + dot * 0.35,
            wound >= 1 ? '#ff6b6b' : colour,
          )
        }
  }
}

function drawWords(simulation: Look, renderer: Renderer) {
  const { game } = simulation
  const left = game.until - gameTick(simulation)
  if (game.held || game.phase !== 'ready' || left <= 0) return
  const count = String(Math.ceil(left / 30))
  for (const [shift, color] of [
    [2, '#0d2b45'],
    [0, '#ffffff'],
  ] as const)
    drawText2D(renderer, count, 120 + shift, 62 + shift, { size: 44, color, align: 'center' })
}

function drawCrown(simulation: Look, renderer: Renderer) {
  const { game } = simulation
  if (game.phase !== 'crown') return
  const winner = simulation.query(penguin, position2D).find((entity) => entity.get(penguin)!.place === game.winner)
  if (!winner) return
  const { x, y } = winner.get(position2D)!
  const top = y - 26 + sine(clock(simulation, renderer) / 8) * 2
  drawRect2D(renderer, x - 9, top + 6, 18, 5, '#ffd166')
  for (const side of [-1, 0, 1]) {
    drawRect2D(renderer, x + side * 7 - 2, top, 4, 8, '#ffd166')
    drawCircle2D(renderer, x + side * 7, top - 1, 2, '#ff6b6b')
  }
}

export const drawing = (colours: Colours) => [drawSea, drawIce, drawFish, drawPenguins(colours), drawCrown, drawWords]
