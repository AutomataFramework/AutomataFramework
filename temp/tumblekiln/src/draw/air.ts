// What speed does to the air: dust from her feet, streaks, the trail of a rolling ball, and spilled beads.
import {
  type Renderer,
  type Vector3D,
  clamp,
  gameTick,
  motionLevel,
  seededRandom,
  ticksPerSecond,
} from '@automataframework/core'
import { drawFigure, drawSprite3D } from '@automataframework/3d'
import { compose } from '@automataframework/3d/scene'
import { headingAt, nodeAt, paths, place3D } from '../course.ts'
import { about, flatten } from '../figures/shape.ts'
import { type PlayView, ago } from '../rules/state.ts'
import { shownAt } from './hero.ts'

const soft = { cutout: 0, filter: 'linear', owner: 900 } as const
const scatter = (seed: number) => {
  const random = seededRandom(seed)
  return () => random() * 2 - 1
}

/** Where she was `ticks` ago, near enough for a trail. */
function was({ hero }: PlayView['game'], ticks: number): { at: Vector3D; up: Vector3D } {
  const back = ticks / ticksPerSecond
  if (hero.path >= 0) return nodeAt(paths[hero.path]!, hero.s - hero.speed * back)
  return {
    at: { x: hero.at.x - hero.vx * back, y: hero.at.y - hero.vy * back - 16 * back * back, z: hero.at.z },
    up: hero.up,
  }
}

function drawDust({ game }: PlayView, renderer: Renderer, now: number) {
  const { hero } = game
  const pace = Math.abs(hero.speed)
  const busy = hero.path >= 0 && (hero.braking || pace > 9 || hero.wound > 0)
  const landed = ago(now, hero.landedAt)
  const strength = hero.wound > 0 ? 1 : hero.braking ? 1 : clamp((pace - 8) / 7)
  if (busy)
    for (let puff = 0; puff < 7; puff++) {
      const cycle = puff / 7 + now / 30
      const age = cycle % 1
      const toss = scatter(puff * 13 + Math.floor(cycle) * 5)
      const { at, up } =
        hero.wound > 0
          ? { at: { ...hero.at, x: hero.at.x - hero.facing * age * 2.6 }, up: hero.up }
          : was(game, 3 + age * 27)
      const lift = 0.3 + age * (0.55 + toss() * 0.25) * strength
      drawSprite3D(renderer, 'cloud', {
        ...soft,
        position3D: place3D(at.x + up.x * lift, at.y + up.y * lift, at.z + 0.35 + toss() * 0.4),
        billboard: 'camera',
        scale: (0.55 + age * 0.95) * (0.6 + strength * 0.4) * (1 + toss() * 0.2),
        colour: '#fff6e6',
        alpha: strength * 0.95 * Math.min(1, (1 - age) * 2.2) * Math.min(1, age * 9),
        order: 1,
      })
    }
  if (landed < 22 && hero.path >= 0)
    for (let puff = 0; puff < 10; puff++) {
      const [share, side] = [landed / 22, puff % 2 ? 1 : -1]
      const { at } = nodeAt(paths[hero.path]!, hero.s - hero.speed * (landed / ticksPerSecond))
      drawSprite3D(renderer, 'cloud', {
        ...soft,
        position3D: place3D(at.x + side * (0.3 + share * (0.8 + puff * 0.12)), at.y + 0.25 + share * 0.3, at.z + 0.3),
        billboard: 'camera',
        scale: 0.45 + share * 0.7,
        colour: '#fff1d6',
        alpha: 0.9 * (1 - share),
        order: 1,
      })
    }
}

/** A curled hero leaves a band of light behind her, and so does a dart. */
function drawTrail({ game }: PlayView, renderer: Renderer) {
  const { hero } = game
  const pace = hero.path >= 0 ? Math.abs(hero.speed) : Math.hypot(hero.vx, hero.vy)
  const path = paths[hero.path]
  const rings = path ? [...path.loops, ...path.twists] : []
  const round = rings.some(({ from, to }) => hero.s > from - 6 && hero.s < to + 6)
  if (!(hero.curled || round) || pace < 9 || game.lostAt >= 0) return
  const strength = clamp((pace - (round ? 7 : 10)) / (round ? 9 : 16))
  for (let step = 26; step > 0; step--) {
    const { at, up } = was(game, step * 0.42)
    const share = step / 26
    drawSprite3D(renderer, 'band', {
      ...soft,
      position3D: place3D(at.x + up.x * 0.76, at.y + up.y * 0.76, at.z + hero.aside - 0.35),
      billboard: 'camera',
      scale: 1.45 * (1 - share * 0.8),
      colour: share < 0.2 ? '#ffb52e' : '#ff7a08',
      alpha: strength * 0.6 * (1 - share) ** 0.7,
      order: 1,
    })
  }
}

/** Thin bright lines that rush past when she is flat out. */
function drawStreaks({ game }: PlayView, renderer: Renderer, now: number) {
  const { hero, eye } = game
  const vx = hero.path >= 0 ? hero.way.x * hero.speed : hero.vx
  const strength = clamp((Math.abs(vx) - 19) / 13)
  if (strength <= 0) return
  const turn = headingAt(eye.x)
  for (let line = 0; line < 16; line++) {
    const cycle = line * 0.618 + now / 19
    const toss = scatter(line * 31 + Math.floor(cycle) * 7)
    const [high, deep] = [hero.at.y + 1.6 + toss() * 1.9, -1 - Math.abs(toss()) * 1.6]
    const along = (0.5 - (cycle % 1)) * eye.far * 2.4 * Math.sign(vx)
    const half = Math.SQRT1_2
    const [c, n] = [Math.cos(turn / 2), Math.sin(turn / 2)]
    drawSprite3D(renderer, 'streak', {
      ...soft,
      position3D: place3D(eye.x + along, high, deep),
      rotation3D: { x: n * half, y: n * half, z: c * half, w: c * half },
      billboard: 'free',
      scale: 1.6 + strength * 3,
      alpha: strength * 0.34 * Math.sin((cycle % 1) * Math.PI),
      order: 3,
    })
  }
}

/** Beads that a hit shook loose, and the sparks of one just taken. */
function drawBeads({ game }: PlayView, renderer: Renderer, now: number) {
  const { spill } = game
  const age = ago(now, spill.at) / ticksPerSecond
  if (age < 1.3) {
    const toss = scatter(spill.at + 5)
    for (let bead = 0; bead < spill.count; bead++) {
      const [x, y] = [toss() * 7, 6 + toss() * 4.5]
      const size = 1.05 * clamp((1.3 - age) * 3)
      const place = place3D(spill.x + x * age, spill.y + y * age - 14 * age * age, 0.8 + toss() * 0.8)
      drawFigure(
        renderer,
        'bead',
        flatten([compose(place, about('y', age * 9 + bead), { x: size, y: size, z: size })]),
        { owner: 2400 + bead },
      )
    }
  }
  const taken = ago(now, game.takenAt)
  if (taken < 16) {
    const toss = scatter(game.takenAt)
    const share = taken / 16
    for (let spark = 0; spark < 7; spark++) {
      const at = shownAt(game.hero, game.hero.up, 0.9)
      drawSprite3D(renderer, 'spark', {
        ...soft,
        position3D: { x: at.x + toss() * (0.4 + share), y: at.y + toss() * (0.4 + share), z: at.z + 0.5 },
        billboard: 'camera',
        scale: 0.7 * (1 - share),
        colour: '#fff6b0',
        alpha: 1 - share,
        order: 4,
      })
    }
  }
}

export function drawAir(simulation: PlayView, renderer: Renderer) {
  const now = gameTick(simulation)
  drawDust(simulation, renderer, now)
  drawTrail(simulation, renderer)
  if (motionLevel(renderer) === 0) drawStreaks(simulation, renderer, now)
  drawBeads(simulation, renderer, now)
}
