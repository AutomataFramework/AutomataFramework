// Everything behind the level: sky, sun, clouds, hills and sea stacks.
import { clear2D, drawCircle2D, drawOnPlane2D, drawRect2D, drawSprite2D } from '@automataframework/2d'
import { type Renderer, sine } from '@automataframework/core'
import { type Look, between, clock, moodNow, planeView, thin } from './view.ts'

const bands = 14
const horizon = 150

function drawAir(simulation: Look, renderer: Renderer, now: number) {
  const { sky, sun, farSea } = moodNow(simulation)
  const view = planeView(simulation, renderer, 0)
  const wide = view.right - view.left
  const tall = horizon + 60
  drawRect2D(renderer, view.left, view.top, wide, Math.max(1, -60 - view.top), sky[0])
  for (let band = 0; band < bands; band += 1) {
    const share = band / (bands - 1)
    const colour = share < 0.5 ? between(sky[0], sky[1], share * 2) : between(sky[1], sky[2], share * 2 - 1)
    drawRect2D(renderer, view.left, -60 + (tall * band) / bands, wide, tall / bands + 1, colour)
  }
  if (sun) {
    const pulse = 1 + 0.03 * sine(now / 40)
    const plain = { pivot: [0.5, 0.5], colour: sun.colour } as const
    drawSprite2D(renderer, 'glow', sun.x, sun.y, { ...plain, scale: (sun.size / 9) * pulse, alpha: 0.4 })
    drawCircle2D(renderer, sun.x, sun.y, sun.size, sun.colour)
  }
  for (const [index, [x, y, scale, pace]] of clouds.entries()) {
    const round = wide + 220
    const at = view.left - 110 + ((((x + now * pace) % round) + round) % round)
    drawSprite2D(renderer, 'cloud', at, y, { scale, alpha: 0.34 - index * 0.03, colour: sky[2] })
  }
  drawRect2D(renderer, view.left, horizon, wide, view.bottom - horizon, farSea)
  for (let glint = 0; glint < 16; glint += 1) {
    const x = view.left + ((glint * 97 + now * 0.05 * (1 + (glint % 3))) % wide)
    drawRect2D(renderer, Math.round(x), horizon + 3 + ((glint * 13) % 46), 6 + (glint % 4) * 5, 1, thin(sky[2], 0.4))
  }
}
const clouds = [
  [30, 40, 1, 0.02],
  [170, 14, 2, 0.035],
  [320, 78, 1, 0.026],
  [430, -30, 2, 0.03],
] as const

/** Repeats a wide picture across the view, and fills below it. */
function drawRow(
  renderer: Renderer,
  id: string,
  view: ReturnType<typeof planeView>,
  top: number,
  tall: number,
  colour: string,
) {
  const wide = 256
  for (let left = Math.floor(view.left / wide) * wide; left < view.right; left += wide)
    drawSprite2D(renderer, id, left, top, { colour })
  drawRect2D(renderer, view.left, top + tall, view.right - view.left, Math.max(1, view.bottom - top - tall), colour)
}

export function drawCoast(simulation: Look, renderer: Renderer) {
  const mood = moodNow(simulation)
  clear2D(renderer, mood.sky[0])
  const now = clock(simulation, renderer)
  drawOnPlane2D(renderer, 'sky', () => drawAir(simulation, renderer, now))
  drawOnPlane2D(renderer, 'far', () =>
    drawRow(renderer, 'hills', planeView(simulation, renderer, 0.18), 88, 96, mood.hills),
  )
  drawOnPlane2D(renderer, 'near', () =>
    drawRow(renderer, 'stack', planeView(simulation, renderer, 0.45), 66, 160, mood.stacks),
  )
}

const drops = 46
/** Rain in front of everything in the storm. */
export function drawRain(simulation: Look, renderer: Renderer) {
  if (simulation.game.levels.now !== 'storm') return
  const now = clock(simulation, renderer)
  const view = planeView(simulation, renderer, 1)
  const wide = view.right - view.left
  const tall = view.bottom - view.top
  for (let drop = 0; drop < drops; drop += 1) {
    const pace = 5.5 + (drop % 5) * 0.7
    const y = (drop * 71 + now * pace) % tall
    const x = (drop * 137 - now * pace * 0.35) % wide
    drawRect2D(
      renderer,
      Math.round(view.left + (x < 0 ? x + wide : x)),
      Math.round(view.top + y),
      1,
      7 + (drop % 3) * 3,
      thin('#cfe6f0', 0.26),
    )
  }
}
