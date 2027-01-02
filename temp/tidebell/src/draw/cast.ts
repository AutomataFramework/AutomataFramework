// The keeper, the creatures and the things standing in the level.
import { drawRect2D, drawSprite2D, drawTilemap2D } from '@automataframework/2d'
import { type Renderer, position2D, sine } from '@automataframework/core'
import { door, savePoint } from '@automataframework/extensions/levels'
import { isDead } from '@automataframework/extensions/life'
import { cellsOf, isRock, letterAt } from '../map.ts'
import { crab, gate, jelly, keeper, lastBell, type newKeeper, page, pearl, raft, urchin } from '../things.ts'
import { tile } from '../levels.ts'
import { type Look, clock, levelNow, moodNow, planeView, thin } from './view.ts'

const middle = [0.5, 0.5] as const
const foot = [0.5, 1] as const

export function drawRock(simulation: Look, renderer: Renderer) {
  drawTilemap2D(renderer, `map-${levelNow(simulation).id}`)
}

/** Weed on the floors, leaning with the water. */
export function drawWeed(simulation: Look, renderer: Renderer) {
  const level = levelNow(simulation)
  const { weed } = moodNow(simulation)
  const view = planeView(simulation, renderer, 1)
  const now = clock(simulation, renderer)
  for (const { column, row } of cellsOf(level)) {
    const x = column * tile
    if (x < view.left - tile || x > view.right || (column * 7 + row * 3) % 5 > 1) continue
    if (!isRock(letterAt(level, column, row)) || letterAt(level, column, row - 1) !== '.') continue
    drawSprite2D(renderer, 'weed-sheet', x + 8, row * tile + 1, {
      pivot: foot,
      frame: (column * 5 + row) % 3,
      colour: weed,
      rotation: row * tile > simulation.game.sea.y ? sine(now / 34 + column) * 0.12 : 0,
    })
  }
}

export function drawPlaces(simulation: Look, renderer: Renderer) {
  const now = clock(simulation, renderer)
  const { game } = simulation
  for (const entity of simulation.query(door, position2D)) {
    if (entity.get(door)!.id !== 'out') continue
    const { x, y } = entity.get(position2D)!
    drawSprite2D(renderer, 'door-sheet', x, y + 12, { pivot: foot, frame: Math.floor(now / 16) })
  }
  for (const entity of simulation.query(savePoint, position2D)) {
    const { x, y } = entity.get(position2D)!
    const lit = game.lamps.includes(`${game.levels.now}-${entity.get(savePoint)!.id}`)
    drawSprite2D(renderer, 'lamp-sheet', x, y + 12, { pivot: foot, frame: lit ? 1 + (Math.floor(now / 9) % 2) : 0 })
  }
  for (const entity of simulation.query(lastBell, position2D)) {
    const { x, y } = entity.get(position2D)!
    const swing = game.homeAt ? Math.round(sine((now - game.homeAt) / 9)) + 1 : 1
    drawSprite2D(renderer, 'bell-sheet', x, y + 11, { pivot: foot, frame: swing })
  }
  for (const entity of simulation.query(gate, position2D)) {
    const { open, high, rows, movedAt } = entity.get(gate)!
    const { x, y } = entity.get(position2D)!
    // An open gate leaves its top bars showing, so its place is never in doubt.
    const share = Math.min(1, (now - movedAt) / 12)
    const shut = open ? 1 - share : share
    const long = Math.max(5, shut * rows * tile)
    const top = y - (rows * tile) / 2
    for (let down = 0; down < rows; down += 1) {
      const from = top + long - (down + 1) * tile
      if (from + tile > top) drawSprite2D(renderer, 'gate-sheet', x - 8, Math.round(from), { frame: high ? 1 : 0 })
    }
  }
}

export function drawFinds(simulation: Look, renderer: Renderer) {
  const now = clock(simulation, renderer)
  for (const entity of simulation.query(pearl, position2D)) {
    const { x, y } = entity.get(position2D)!
    const frame = Math.floor(now / 7 + x) % 12
    drawSprite2D(renderer, 'glow', x, y, { pivot: middle, scale: 0.4, alpha: 0.3, colour: '#ffd9ec' })
    drawSprite2D(renderer, 'pearl-sheet', x, y + sine(now / 22 + x) * 1.6, { pivot: middle, frame: Math.min(3, frame) })
  }
  for (const entity of simulation.query(page, position2D)) {
    const { x, y } = entity.get(position2D)!
    drawSprite2D(renderer, 'glow', x, y, { pivot: middle, scale: 0.5, alpha: 0.4, colour: '#ffe6a0' })
    drawSprite2D(renderer, 'page-picture', x, y + sine(now / 26) * 2, { pivot: middle, rotation: sine(now / 40) * 0.1 })
  }
}

export function drawCreatures(simulation: Look, renderer: Renderer) {
  const now = clock(simulation, renderer)
  for (const entity of simulation.query(urchin, position2D)) {
    const { x, y } = entity.get(position2D)!
    drawSprite2D(renderer, 'urchin-sheet', x, y + 1, { pivot: middle, frame: Math.floor(now / 20 + x) % 2 })
  }
  for (const entity of simulation.query(raft, position2D))
    drawSprite2D(renderer, 'raft-picture', entity, { pivot: [0.5, 0] })
  for (const entity of simulation.query(crab, position2D)) {
    const { tucked, way } = entity.get(crab)!
    drawSprite2D(renderer, 'crab-sheet', entity, {
      pivot: [0.5, 0.62],
      frame: tucked ? 2 : Math.floor(now / 7) % 2,
      flipX: way < 0,
    })
  }
  for (const entity of simulation.query(jelly, position2D)) {
    const { dry, squashedAt } = entity.get(jelly)!
    const frame = dry ? (now - squashedAt < 9 ? 3 : 2) : Math.floor(now / 22 + entity.get(position2D)!.x) % 2
    drawSprite2D(renderer, 'jelly-sheet', entity, { pivot: dry ? [0.5, 0.56] : middle, frame })
  }
}

type Keeper = ReturnType<typeof newKeeper>
/** Which drawing shows what the keeper is doing. See `art/keeper.ts` for the order. */
function pose(own: Keeper, now: number) {
  if (now - own.rungAt < 16 && !own.swimming) return 10
  if (own.swimming) return 8 + (Math.floor(now / (now < own.strokeUntil ? 3 : 9)) % 2)
  if (!own.grounded) return own.velocity.y < 30 ? 6 : 7
  if (Math.abs(own.velocity.x) > 12) return 2 + (Math.floor(own.stride / 8) % 4)
  return Math.floor(now / 34) % 2
}

export function drawKeeper(simulation: Look, renderer: Renderer) {
  const now = clock(simulation, renderer)
  const { life } = simulation.game
  for (const entity of simulation.query(keeper, position2D)) {
    const own = entity.get(keeper)! as Keeper
    // Safe after a sting: blinking says so.
    if (!isDead(life) && now < life.health.safeUntil && life.deaths + life.health.now < life.health.most + life.deaths)
      if (Math.floor(now / 4) % 2) continue
    const tilt = own.swimming ? own.velocity.x / 340 : isDead(life) ? 1.5 : 0
    drawSprite2D(renderer, 'keeper-sheet', entity, {
      pivot: middle,
      frame: pose(own, now),
      flipX: own.facing < 0,
      rotation: tilt,
    })
  }
}

/** The Undertow: nothing at all, with a torn edge. */
export function drawDark(simulation: Look, renderer: Renderer) {
  if (!levelNow(simulation).chased) return
  const view = planeView(simulation, renderer, 1)
  const now = clock(simulation, renderer)
  const { x } = simulation.game.dark
  if (x + 40 < view.left) return
  const front = Math.round(x - 26)
  drawRect2D(renderer, view.left, view.top, Math.max(1, front - view.left + 1), view.bottom - view.top, '#0a0618')
  const slide = (now * 0.4) % 128
  for (let y = Math.floor(view.top / 128) * 128 - slide; y < view.bottom; y += 128)
    drawSprite2D(renderer, 'dark-edge', front, Math.round(y))
  for (let spark = 0; spark < 10; spark += 1) {
    const y = view.top + ((spark * 61 + now * 0.7) % (view.bottom - view.top))
    drawRect2D(
      renderer,
      Math.round(front + 22 + sine(now / 19 + spark * 1.7) * 14),
      Math.round(y),
      2,
      2,
      thin('#a884ff', 0.45),
    )
  }
}
