import { clear2D, drawRect2D, drawSprite2D, drawText2D, view2D } from '@automataframework/2d'
import { drawLight2D } from '@automataframework/2d/light'
import {
  type Renderer,
  type SimulationView,
  type Vector2D,
  angleOf,
  clamp,
  distance2D,
  ease,
  gameTick,
  lerp,
  lerp2D,
  position2D,
  sine,
  cosine,
  ticksFromSeconds,
} from '@automataframework/core'
import { drawGround, drawTrees } from './garden.ts'
import { middleOf } from './thread.ts'
import {
  closing,
  closingTicks,
  ember,
  endingTicks,
  fullLight,
  glade,
  night,
  nightTicks,
  rising,
  risingTicks,
  shade,
} from './things.ts'

const middle = [0.5, 0.5] as const
const flat = { pivot: middle, filter: 'linear', shading: 'unlit' } as const
const shadeColours = { drifter: '#a274ff', snipper: '#ff4f6d', firefly: '#7dffc4' } as const

/** Seconds of play, smooth between ticks. Everything that breathes or flickers reads it. */
const clock = (simulation: SimulationView, renderer: Renderer) => gameTick(simulation) + renderer.tickProgress

/** A glow stays under half strength: at half or more, an unlit sprite cuts a hard hole in the light around it. */
function glow(renderer: Renderer, at: Vector2D, radius: number, colour: string, alpha: number) {
  drawSprite2D(
    renderer,
    'glow',
    { x: at.x, y: at.y },
    { ...flat, scale: radius / 64, colour, alpha: Math.min(alpha, 0.48) },
  )
}

/** How far dawn has come up (1) or the dark has closed in (-1). */
function endingShare(simulation: SimulationView, now: number) {
  const { ending, endsAt } = simulation.shared(night).get()
  if (!ending) return 0
  return clamp(1 - (endsAt - now) / endingTicks) * (ending === 'dawn' ? 1 : -1)
}

/** The night is deepest at the start, and the sky warms before dawn. */
export function lightGlade(simulation: SimulationView, renderer: Renderer) {
  const now = clock(simulation, renderer)
  const { light, left } = simulation.shared(night).get()
  const end = endingShare(simulation, now)
  const late = clamp((1 - left / nightTicks - 0.6) / 0.4)
  const strength = light / fullLight
  drawLight2D(
    renderer,
    { id: 'night', type: 'ambient', colour: '#6f7fd6', intensity: 0.62 + (end < 0 ? end * 0.4 : 0) },
    { x: 0, y: 0 },
  )
  drawLight2D(
    renderer,
    { id: 'dawn', type: 'ambient', colour: '#ff9a7a', intensity: late * 0.22 + Math.max(0, end) * 0.5 },
    { x: 0, y: 0 },
  )
  drawLight2D(
    renderer,
    {
      id: 'wick',
      type: 'point',
      colour: '#ffb060',
      intensity: (0.3 + strength * 0.75) * (1 - Math.abs(end)),
      radius: 90 + strength * 170,
      softness: 6,
      flicker: { amount: 0.08 + (1 - strength) * 0.2, speed: 2.3 },
    },
    glade.middle,
  )
  for (const entity of simulation.query(ember, position2D)) {
    const { player, thread } = entity.get(ember)!
    drawLight2D(
      renderer,
      { id: `ember-${player}`, type: 'point', colour: '#ff9c4a', intensity: 0.9, radius: 86, softness: 4 },
      entity,
    )
    for (const [index, share] of [0.35, 0.7].entries()) {
      const at = thread[Math.floor(thread.length * share)]
      if (at)
        drawLight2D(
          renderer,
          {
            id: `thread-${player}-${index}`,
            type: 'point',
            colour: '#ff7448',
            intensity: 0.4,
            radius: 60,
            castsShadow: false,
          },
          at,
        )
    }
  }
  for (const entity of simulation.query(closing)) {
    const { born, middle: at, burned, caught } = entity.get(closing)!
    const share = clamp((now - born) / closingTicks)
    if (caught.length || burned)
      drawLight2D(
        renderer,
        {
          id: `loop-${born}`,
          type: 'point',
          colour: burned ? '#ff5a4a' : '#fff0c0',
          intensity: 2.2 * (1 - share),
          radius: 130,
          castsShadow: false,
        },
        at,
      )
  }
}

export function drawFloor(_simulation: SimulationView, renderer: Renderer) {
  clear2D(renderer, '#0b1024')
  drawGround(renderer)
}

/** The thread runs from white hot at the ember to a dull red end. */
function heat(share: number) {
  const part = (from: number, to: number, last: number) =>
    Math.round(share > 0.5 ? lerp(to, from, share * 2 - 1) : lerp(last, to, share * 2))
      .toString(16)
      .padStart(2, '0')
  return `#${part(255, 255, 196)}${part(236, 150, 60)}${part(170, 66, 92)}`
}

function drawThread(renderer: Renderer, points: readonly Vector2D[], now: number) {
  const last = points.length - 1
  for (let index = 0; index < last; index += 3)
    glow(renderer, points[index]!, 9 + (index / last) * 6, heat(index / last), 0.3 * clamp(index / 7))
  for (let index = 0; index < last; index += 1) {
    const point = points[index]!
    const next = points[index + 1]!
    const share = (index + 1) / last
    const width = lerp(1.2, 3.6, share) * (1 + 0.14 * sine(now / 5 - index * 0.5))
    // Each piece runs a little into the next, so a bend shows no gap.
    const long = distance2D(point, next) + width * 0.5
    const at = lerp2D(point, next, 0.5)
    const rotation = angleOf(next.y - point.y, next.x - point.x)
    drawRect2D(renderer, { x: at.x - long / 2, y: at.y - width / 2, rotation }, long, width, heat(share))
  }
}

/** Until the first catch, a dotted ring shows the loop to draw. */
export function drawGuide(simulation: SimulationView, renderer: Renderer) {
  const now = clock(simulation, renderer)
  const { score, ending } = simulation.shared(night).get()
  const shades = [...simulation.query(shade, position2D)].slice(0, 3)
  if (score || ending || shades.length < 3 || now > ticksFromSeconds(20)) return
  const at = middleOf(shades.map((entity) => entity.get(position2D)!))
  for (let dot = 0; dot < 22; dot += 1) {
    const angle = (dot / 22) * Math.PI * 2 + now / 90
    const lit = 0.55 + 0.45 * sine(angle * 2 - now / 9)
    const place = { x: at.x + cosine(angle) * 40, y: at.y + sine(angle) * 40 }
    drawSprite2D(renderer, 'bead', place, { ...flat, scale: 0.13, colour: '#ffd884', alpha: lit })
  }
}

export function drawThreads(simulation: SimulationView, renderer: Renderer) {
  const now = clock(simulation, renderer)
  for (const entity of simulation.query(ember, position2D)) {
    const { thread } = entity.get(ember)!
    if (thread.length > 1) drawThread(renderer, thread, now)
  }
  for (const entity of simulation.query(closing)) {
    const { born, loop, middle: at, caught, burned } = entity.get(closing)!
    const share = clamp((now - born) / closingTicks)
    const shut = burned ? 0 : ease('inCubic', share)
    const colour = burned ? '#ff5a4a' : caught.length ? '#fff6d8' : '#ffb347'
    const alpha = 1 - share
    if (caught.length) glow(renderer, at, 60 + caught.length * 8, '#ffd27a', 0.55 * alpha)
    for (const point of loop) {
      const drawn = lerp2D(point, at, shut)
      drawSprite2D(renderer, 'glow', drawn, { ...flat, scale: 0.2, colour, alpha: alpha * 0.8 })
      drawSprite2D(renderer, 'bead', drawn, { ...flat, scale: 0.2, colour, alpha })
    }
    for (const { kind, x, y } of caught) {
      const drawn = lerp2D({ x, y }, at, ease('inQuad', share))
      drawSprite2D(renderer, kind === 'drifter' ? 'shade' : kind, drawn, {
        ...flat,
        pixelsPerUnit: 5,
        scale: 1 - share,
        rotation: share * 5,
      })
    }
  }
}

export function drawShades(simulation: SimulationView, renderer: Renderer) {
  const now = clock(simulation, renderer)
  const fade = 1 - Math.abs(endingShare(simulation, now))
  for (const entity of simulation.query(shade, position2D)) {
    const { kind, phase, waitUntil } = entity.get(shade)!
    const at = entity.get(position2D)!
    const breath = sine(now / 11 + phase)
    if (kind === 'firefly') {
      glow(renderer, at, 26 + breath * 5, shadeColours.firefly, 0.6 * fade)
      drawSprite2D(renderer, 'firefly', entity, { ...flat, pixelsPerUnit: 5.4, rotation: breath * 0.2, alpha: fade })
      continue
    }
    glow(renderer, at, 17, shadeColours[kind], 0.3 * fade)
    if (kind === 'drifter')
      drawSprite2D(renderer, 'shade', entity, {
        ...flat,
        pixelsPerUnit: 5.6,
        scale: 1 + breath * 0.06,
        rotation: breath * 0.1,
        alpha: fade,
      })
    else {
      const heading = angleOf(glade.middle.y - at.y, glade.middle.x - at.x)
      const shiver = now < waitUntil ? sine(now * 1.7) * 0.14 : breath * 0.08
      drawSprite2D(renderer, 'snipper', entity, {
        ...flat,
        pixelsPerUnit: 5.4,
        rotation: heading + shiver,
        alpha: fade,
      })
    }
  }
}

export function drawWick(simulation: SimulationView, renderer: Renderer) {
  const now = clock(simulation, renderer)
  const strength = simulation.shared(night).get().light / fullLight
  const end = endingShare(simulation, now)
  const lit = end < 0 ? 1 + end : 1
  const flicker = 1 + 0.05 * sine(now / 4) + 0.04 * sine(now / 2.3)
  const { middle: at } = glade
  drawSprite2D(renderer, 'lantern', at, {
    pivot: [0.5, 0.62],
    pixelsPerUnit: 5.2,
    filter: 'linear',
    shading: strength > 0 ? 'unlit' : 'lit',
  })
  glow(renderer, { x: at.x, y: at.y - 5 }, (26 + strength * 34) * flicker, '#ffb060', (0.25 + strength * 0.45) * lit)
  glow(renderer, { x: at.x, y: at.y - 3 }, 16 * flicker, '#fff6d8', 0.45 * lit * clamp(strength * 4))
}

/** The wick's light as a ring of beads: the first thing to look at, with no need to read the HUD. */
export function drawLight(simulation: SimulationView, renderer: Renderer) {
  const { light } = simulation.shared(night).get()
  const beads = 30
  for (let bead = 0; bead < beads; bead += 1) {
    const angle = (bead / beads - 0.25) * Math.PI * 2
    const at = { x: glade.middle.x + cosine(angle) * 30, y: glade.middle.y - 2 + sine(angle) * 30 }
    const on = bead < (light / fullLight) * beads
    const colour = on ? (light > 30 ? '#ffd884' : '#ff4f6d') : '#141a38'
    drawSprite2D(renderer, 'bead', at, { ...flat, scale: on ? 0.13 : 0.09, colour, alpha: on ? 1 : 0.7 })
  }
}

export function drawEmbers(simulation: SimulationView, renderer: Renderer) {
  const now = clock(simulation, renderer)
  for (const entity of simulation.query(ember, position2D)) {
    const { heading, hurtUntil, dashUntil } = entity.get(ember)!
    const at = entity.get(position2D)!
    const hurt = now < hurtUntil
    const dashing = now < dashUntil
    glow(renderer, at, dashing ? 40 : 27, hurt ? '#a274ff' : '#ffb347', hurt ? 0.4 : 0.75)
    drawSprite2D(renderer, 'ember', entity, {
      ...flat,
      pixelsPerUnit: dashing ? 4 : 5,
      rotation: heading,
      alpha: hurt ? 0.55 + 0.35 * sine(now) : 1,
    })
  }
}

export function drawCanopy(_simulation: SimulationView, renderer: Renderer) {
  drawTrees(renderer)
}

/** Points rise from a catch. They sit above the light, so they are the same in any dark. */
export function drawPoints(simulation: SimulationView, renderer: Renderer) {
  const now = clock(simulation, renderer)
  for (const entity of simulation.query(rising, position2D)) {
    const { born, points, count } = entity.get(rising)!
    const { x, y } = entity.get(position2D)!
    const share = clamp((now - born) / risingTicks)
    const size = Math.round(Math.min(30, 13 + count * 2.5))
    const top = y - size / 2 - 26 * ease('outCubic', share)
    const faded = Math.round((1 - clamp(share * 3 - 2)) * 15).toString(16)
    drawText2D(renderer, `+${points}`, x + 1, top + 1.5, { size, align: 'center', color: `#0b0d1e${faded}${faded}` })
    drawText2D(renderer, `+${points}`, x, top, { size, align: 'center', color: `#fff1c2${faded}${faded}` })
  }
  const end = endingShare(simulation, now)
  if (!end) return
  const { left, top, right, bottom } = view2D(renderer)
  const veil = Math.round(Math.abs(end) * 70)
    .toString(16)
    .padStart(2, '0')
  drawRect2D(renderer, left, top, right - left, bottom - top, `${end > 0 ? '#ffb98a' : '#05060f'}${veil}`)
}
