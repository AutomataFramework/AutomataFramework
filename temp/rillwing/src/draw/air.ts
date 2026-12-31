// Everything that floats, falls or sprays: thistledown, waterfalls, wind, water and loose feathers.
import {
  type Renderer,
  type Vector3D,
  clamp,
  gameTick,
  motionLevel,
  seededRandom,
  ticksPerSecond,
} from '@automataframework/core'
import { drawSprite3D } from '@automataframework/3d'
import { canyonLength, nest3D, place3D, rimHeight, wallAt } from '../canyon.ts'
import { type PlayView, heading } from '../rules/flight.ts'

const soft = { cutout: 0, filter: 'linear', owner: 900 } as const
const add = (a: Vector3D, b: Vector3D, share = 1): Vector3D => ({
  x: a.x + b.x * share,
  y: a.y + b.y * share,
  z: a.z + b.z * share,
})
/** Steady random numbers for one drop of one burst. */
const scatter = (seed: number) => {
  const random = seededRandom(seed)
  return () => random() * 2 - 1
}

function drawDown({ game }: PlayView, renderer: Renderer, seconds: number) {
  for (const [index, { at3D, taken }] of game.down.entries()) {
    if (taken) continue
    const far = Math.hypot(at3D.x - game.eye.position3D.x, at3D.z - game.eye.position3D.z)
    if (far > 420) continue
    const bob = Math.sin(seconds * 1.7 + index * 0.8) * 0.18
    const position3D = { ...at3D, y: at3D.y + bob }
    // A far string still has to be seen, so each piece grows a little with distance.
    const scale = 1.35 + far * 0.009 + Math.sin(seconds * 3 + index) * 0.05
    drawSprite3D(renderer, 'puff', {
      ...soft,
      position3D,
      billboard: 'camera',
      scale: scale * 3.6,
      colour: '#ffe9a8',
      alpha: 0.16 + Math.min(far / 160, 1) * 0.3,
      order: 1,
    })
    drawSprite3D(renderer, 'down', {
      ...soft,
      position3D,
      billboard: 'camera',
      scale,
      order: 2,
    })
  }
}

type Fall = { lip: Vector3D; foot: Vector3D; wide: number }
/** Side streams that pour off the rim: [metres along, side, width]. */
const falls: readonly Fall[] = (
  [
    [372, 1, 1],
    [532, -1, 1.2],
    [706, 1, 1.6],
    [905, -1, 1.2],
    [1012, 1, 0.8],
    [1560, -1, 1],
    [1716, -1, 1.7],
    [1752, 1, 1.4],
    [1822, -1, 1.9],
  ] as const
).map(([s, side, wide]) => {
  const top = rimHeight(s, side)
  const lip = Math.min(wallAt(side, s, top), wallAt(side, s, top * 0.8))
  return {
    lip: place3D(s, (lip - 0.4) * side, top + 0.4),
    foot: place3D(s, (Math.min(lip, wallAt(side, s, 8)) - 2.6) * side, 3),
    wide,
  }
})
/** The last and greatest one comes over the cliff behind the nest. */
const last = [-3, 0, 3].map((d): Fall => {
  const top = rimHeight(canyonLength - 7, 1)
  return {
    lip: place3D(canyonLength - 1, d, top + 1),
    foot: place3D(canyonLength - 13, d, 1),
    wide: 1.9,
  }
})
function drawFalls({ game }: PlayView, renderer: Renderer, seconds: number) {
  const { position3D: eye } = game.eye
  for (const [index, { lip, foot, wide }] of [...falls, ...last].entries()) {
    const far = Math.hypot(lip.x - eye.x, lip.z - eye.z)
    if (far > 620) continue
    const drops = 17
    const jitter = scatter(index + 5)
    for (let drop = 0; drop < drops; drop++) {
      const share = (((drop + seconds * 2.6) / drops) % 1) ** 1.25
      const [x, z] = [jitter(), jitter()]
      const spread = 0.2 + share * 0.9
      drawSprite3D(renderer, 'fall', {
        ...soft,
        position3D: {
          x: lip.x + (foot.x - lip.x) * share + x * spread * wide,
          y: lip.y + (foot.y - lip.y) * share,
          z: lip.z + (foot.z - lip.z) * share + z * spread * wide,
        },
        billboard: 'y',
        scale: (6.2 + share * 3.6) * (0.7 + wide * 0.3),
        alpha: clamp(share * 9, 0, 1) * 0.72,
        order: 0,
      })
    }
    for (let puff = 0; puff < 7; puff++) {
      const age = (puff / 7 + seconds * 0.23) % 1
      drawSprite3D(renderer, 'puff', {
        ...soft,
        position3D: {
          x: foot.x + jitter() * 3 * age,
          y: foot.y - 1 + age * 5,
          z: foot.z + jitter() * 3 * age,
        },
        billboard: 'camera',
        scale: (6 + age * 12) * wide,
        colour: '#eef6fa',
        alpha: 0.26 * Math.sin(age * Math.PI),
        order: 0,
      })
    }
  }
}

/** Water thrown up by a low pass, and the ring of a splash. */
function drawSpray({ game }: PlayView, renderer: Renderer, now: number) {
  const { place3D: at } = game
  const low = clamp(1 - (at.y - 0.6) / 2.6) * clamp(game.speed / 24)
  const way = heading(game.yaw, 0)
  const right = { x: -way.z, y: 0, z: way.x }
  if (low > 0)
    for (let drop = 0; drop < 40; drop++) {
      const age = ((drop * 0.618 + now / 21) % 1) * 0.9
      const toss = scatter(drop * 7 + Math.floor(drop * 0.618 + now / 21))
      const side = drop % 2 ? 1 : -1
      const out = add(add(at, way, 0.4 - age * 5.4), right, side * (0.35 + age * 1.5 + toss() * 0.18))
      drawSprite3D(renderer, 'puff', {
        ...soft,
        position3D: {
          ...out,
          y: 0.1 + (0.9 + toss() * 0.5) * low * age * (1 - age) * 4,
        },
        billboard: 'camera',
        scale: 0.16 + age * 0.5,
        colour: '#f4fbff',
        alpha: low * 0.85 * (1 - age),
        order: 2,
      })
    }
}

/** Air that streams past when the bird is fast or close to something. */
function drawWind({ game }: PlayView, renderer: Renderer, now: number) {
  const strength = clamp(game.eye.rush * 0.9 + (now - game.rolledAt < 70 && game.rolledAt >= 0 ? 0.6 : 0))
  if (strength < 0.08) return
  const way = heading(game.eye.yaw, game.eye.pitch)
  const right = { x: Math.cos(game.eye.yaw), y: 0, z: Math.sin(game.eye.yaw) }
  // Each streak lies along the way the bird goes: its picture's height becomes its length.
  const half = Math.PI / 4 + game.eye.pitch / 2
  const [sin, cos] = [Math.sin(-half), Math.cos(half)]
  const [turn, still] = [Math.sin(-game.eye.yaw / 2), Math.cos(-game.eye.yaw / 2)]
  const rotation3D = {
    x: still * sin,
    y: turn * cos,
    z: -turn * sin,
    w: still * cos,
  }
  for (let line = 0; line < 26; line++) {
    const cycle = line * 0.618 + now / 24
    const place = scatter(line * 31 + Math.floor(cycle) * 7)
    const angle = place() * Math.PI
    const out = 2.4 + Math.abs(place()) * 4.5
    const along = 26 - (cycle % 1) * 38
    const centre = add(add(game.place3D, way, along), right, Math.cos(angle) * out)
    drawSprite3D(renderer, 'streak', {
      ...soft,
      position3D: { ...centre, y: centre.y + Math.sin(angle) * out * 0.8 },
      rotation3D,
      billboard: 'free',
      scale: 1.6 + strength * 2.6,
      alpha: strength * 0.34 * Math.sin((cycle % 1) * Math.PI),
      order: 3,
    })
  }
}

/** A knock shakes feathers loose. Gathered down breaks into sparks. */
function drawBursts({ game }: PlayView, renderer: Renderer, now: number) {
  const hurt = game.hurtAt < 0 ? Infinity : (now - game.hurtAt) / ticksPerSecond
  if (hurt < 1.6) {
    const toss = scatter(game.hurtAt)
    for (let feather = 0; feather < 14; feather++) {
      const [x, y, z] = [toss(), toss(), toss()]
      const drift = 1 - Math.exp(-hurt * 3)
      drawSprite3D(renderer, feather % 3 ? 'feather' : 'puff', {
        ...soft,
        position3D: {
          x: game.place3D.x + x * 2.6 * drift,
          y: game.place3D.y + y * 1.8 * drift - hurt * hurt * 0.7,
          z: game.place3D.z + z * 2.6 * drift,
        },
        rotation3D: {
          x: 0,
          y: 0,
          z: Math.sin(hurt * 3 + feather),
          w: Math.cos(hurt * 3 + feather),
        },
        billboard: feather % 3 ? 'free' : 'camera',
        scale: feather % 3 ? 0.42 : 0.7,
        alpha: clamp(1.6 - hurt),
        order: 4,
      })
    }
  }
  const taken = game.takenAt < 0 ? Infinity : (now - game.takenAt) / ticksPerSecond
  if (taken < 0.6) {
    const toss = scatter(game.takenAt + 3)
    for (let spark = 0; spark < 12; spark++) {
      const far = 0.4 + taken * 3.2
      drawSprite3D(renderer, 'puff', {
        ...soft,
        position3D: {
          x: game.place3D.x + toss() * far,
          y: game.place3D.y + 0.3 + toss() * far * 0.8,
          z: game.place3D.z + toss() * far,
        },
        billboard: 'camera',
        scale: 0.55 * (1 - taken),
        colour: '#ffe9a8',
        alpha: 1 - taken / 0.6,
        order: 4,
      })
    }
  }
}

/** What the bird brought lies in the nest once it is home. */
function drawLining({ game }: PlayView, renderer: Renderer) {
  if (game.homeAt < 0) return
  const toss = scatter(77)
  for (let tuft = 0; tuft < Math.min(game.carried, 44); tuft++) {
    const [angle, far] = [toss() * Math.PI, Math.sqrt(Math.abs(toss())) * 1.5]
    drawSprite3D(renderer, tuft % 3 ? 'puff' : 'down', {
      ...soft,
      position3D: {
        x: nest3D.x + Math.sin(angle) * far,
        y: nest3D.y + 0.18 + far * 0.1,
        z: nest3D.z + Math.cos(angle) * far,
      },
      billboard: 'camera',
      scale: tuft % 3 ? 0.85 : 0.5,
      colour: '#fff8e6',
      alpha: 0.9,
      order: 0,
    })
  }
}

export function drawAir(simulation: PlayView, renderer: Renderer) {
  const now = gameTick(simulation)
  const seconds = now / ticksPerSecond
  drawFalls(simulation, renderer, seconds)
  drawDown(simulation, renderer, seconds)
  drawSpray(simulation, renderer, now)
  if (motionLevel(renderer) === 0) drawWind(simulation, renderer, now)
  drawBursts(simulation, renderer, now)
  drawLining(simulation, renderer)
}
