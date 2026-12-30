import { drawRect2D, drawSprite2D } from '@automataframework/2d'
import { type Renderer, clamp, position2D, sine } from '@automataframework/core'
import { highSea, keeper, lowSea } from '../things.ts'
import { type Look, clock, levelNow, moodNow, planeView, surface, thin } from './view.ts'

const step = 4
/** The height of the waves at a place. A moving sea is a rough one. */
function wave(x: number, now: number, rough: number) {
  return sine(x / 19 + now / 23) * (1 + rough) + sine(x / 7 - now / 15) * (0.5 + rough * 0.6)
}

/** The water behind the level's things. */
export function drawBackWater(simulation: Look, renderer: Renderer) {
  const { deep, water } = moodNow(simulation)
  const view = planeView(simulation, renderer, 1)
  const top = surface(simulation, renderer)
  if (top > view.bottom) return
  const from = Math.max(top + 1, view.top)
  const wide = view.right - view.left
  drawRect2D(renderer, view.left, from, wide, view.bottom - from, thin(deep, 0.62))
  const now = clock(simulation, renderer)
  for (let ray = 0; ray < 7; ray += 1) {
    const x = Math.floor(view.left / 90) * 90 + ray * 90 + sine(now / 130 + ray * 2) * 16
    for (let part = 0; part < 4; part += 1)
      drawRect2D(
        renderer,
        Math.round(x - part * 7),
        top + 2 + part * 22,
        16 + part * 3,
        22,
        thin(water, 0.26 - part * 0.06),
      )
  }
}

/** A thin sheet of water over everything in it, and the bright line of the surface. */
export function drawFrontWater(simulation: Look, renderer: Renderer) {
  const { water, foam } = moodNow(simulation)
  const view = planeView(simulation, renderer, 1)
  const now = clock(simulation, renderer)
  const top = surface(simulation, renderer)
  const rough = clamp(Math.abs(simulation.game.sea.speed) / 1.2, 0, 1.6)
  if (top - 6 > view.bottom) return
  drawRect2D(renderer, view.left, top + 3, view.right - view.left, Math.max(1, view.bottom - top), thin(water, 0.34))
  for (let x = Math.floor(view.left / step) * step; x < view.right; x += step) {
    const y = Math.round(top + wave(x, now, rough))
    drawRect2D(renderer, x, y, step, top + 3 - y, thin(water, 0.45))
    drawRect2D(renderer, x, y - 1, step, 2, foam)
    if (rough > 0.4 && (x / step) % 3 === 0) drawRect2D(renderer, x, y + 3, step, 1, thin(foam, 0.42))
  }
  for (let bubble = 0; bubble < 14; bubble += 1) {
    const wide = view.right - view.left
    const x = view.left + ((bubble * 83) % wide) + sine(now / 30 + bubble) * 3
    const y = view.bottom - ((bubble * 47 + now * (0.25 + (bubble % 4) * 0.12)) % (view.bottom - view.top))
    if (y > top + 6)
      drawRect2D(renderer, Math.round(x), Math.round(y), 1 + (bubble % 2), 1 + (bubble % 2), thin(foam, 0.4))
  }
}

/** Dashes where the sea will stand after the next bell, so a jump can be planned. */
export function drawMarks(simulation: Look, renderer: Renderer) {
  const level = levelNow(simulation)
  const { foam } = moodNow(simulation)
  const view = planeView(simulation, renderer, 1)
  const y = simulation.game.sea.high ? lowSea(level) : highSea(level)
  for (let x = Math.floor(view.left / 16) * 16; x < view.right; x += 16)
    drawRect2D(renderer, x + 5, y, 6, 1, thin(foam, 0.38))
}

const ringTicks = 46
/** The ring of the bell spreads out from the keeper. */
export function drawRing(simulation: Look, renderer: Renderer) {
  const now = clock(simulation, renderer)
  const [entity] = simulation.query(keeper, position2D)
  if (entity === undefined) return
  const { rungAt } = entity.get(keeper)!
  for (const late of [0, 9]) {
    const share = (now - rungAt - late) / ringTicks
    if (share <= 0 || share >= 1) continue
    drawSprite2D(renderer, 'ripple', entity, {
      pivot: [0.5, 0.5],
      scale: 0.1 + (1 - (1 - share) ** 2) * 2.6,
      alpha: 0.48 * (1 - share),
      colour: '#fff0b8',
      filter: 'linear',
    })
  }
}
