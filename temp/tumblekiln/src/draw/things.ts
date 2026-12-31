// Draws what stands and moves on the course: beads, crocks, lids, jars, bellows, slicks and lamps.
import { type Renderer, type Vector3D, clamp, gameTick, seededRandom, ticksPerSecond } from '@automataframework/core'
import { drawFigure, drawSprite3D, registerFigure } from '@automataframework/3d'
import { compose, multiply } from '@automataframework/3d/scene'
import { nodeAt, paths, place3D, turn3D } from '../course.ts'
import {
  beadMesh,
  bellowsJoints,
  bellowsMesh,
  crockJoints,
  crockMesh,
  lidJoints,
  lidMesh,
  oneJoint,
  shardMesh,
} from '../figures/creatures.ts'
import { type Matrix, about, flatten, framed, posed, rigOf, still, turned, unit } from '../figures/shape.ts'
import { type PlayView, ago } from '../rules/state.ts'
import { bellows, kiln, kilnAside, kilnDeep, lamps, lidAt, slicks } from '../things.ts'
import { jarMesh } from '../figures/jar.ts'

const made = new WeakSet<object>()
const none = { x: 0, y: 0, z: 0 }
const soft = { cutout: 0, filter: 'linear', owner: 900 } as const
const reach = 34

/** A frame that stands on a path, facing along it. */
function standing(path: number, s: number, lift = 0.1): Matrix {
  const { at, way, up } = nodeAt(paths[path]!, s)
  return framed(place3D(at.x + up.x * lift, at.y + up.y * lift, at.z), unit(turn3D(at.x, way)), unit(turn3D(at.x, up)))
}
const facing = (way: number) => compose(none, about('y', way > 0 ? -0.5 : -Math.PI + 0.5))

/** Pieces that fly out of something broken. */
function burst(renderer: Renderer, at: Vector3D, age: number, seed: number, colours: readonly string[], owner: number) {
  if (age > 62) return
  const random = seededRandom(seed)
  const toss = () => random() * 2 - 1
  const seconds = age / ticksPerSecond
  for (let piece = 0; piece < 12; piece++) {
    const [x, y, z, spin] = [toss() * 6.5, 3 + random() * 7, 0.5 + random() * 4, toss() * 14]
    const place = place3D(at.x + x * seconds, at.y + y * seconds - 13 * seconds * seconds, at.z + z * seconds)
    const size = (1 - clamp((age - 44) / 18)) * (0.7 + random() * 0.9)
    const root = compose(place, turned([spin * seconds, piece, spin * seconds * 1.3]), { x: size, y: size, z: size })
    drawFigure(renderer, 'shard', flatten([root]), {
      owner: owner + piece,
      colour: colours[piece % colours.length]! as `#${string}`,
    })
  }
  for (let puff = 0; puff < 7; puff++) {
    const share = age / 34
    if (share > 1) break
    drawSprite3D(renderer, 'puff', {
      ...soft,
      position3D: place3D(at.x + toss() * 1.6 * share ** 0.5, at.y + toss() * 1.2 * share ** 0.5, at.z + 0.4),
      billboard: 'camera',
      scale: 0.9 + share * 1.8,
      colour: '#fff3dc',
      alpha: (1 - share) * 0.6,
      order: 2,
    })
  }
}

export function drawThings(simulation: PlayView, renderer: Renderer) {
  if (!made.has(renderer)) {
    made.add(renderer)
    registerFigure(renderer, 'crock', crockMesh(), rigOf(crockJoints))
    registerFigure(renderer, 'lid', lidMesh(), rigOf(lidJoints))
    registerFigure(renderer, 'bead', beadMesh(), rigOf(oneJoint))
    registerFigure(renderer, 'bellows', bellowsMesh(), rigOf(bellowsJoints))
    registerFigure(renderer, 'shard', shardMesh(), rigOf(oneJoint))
    registerFigure(renderer, 'jar', jarMesh(), rigOf(oneJoint))
  }
  const { game } = simulation
  const now = gameTick(simulation)
  const near = (x: number) => Math.abs(x - game.eye.x) < reach * (game.eye.far / 18)
  for (const [index, bead] of game.beads.entries()) {
    if (bead.taken || !near(bead.x)) continue
    const at = place3D(bead.x, bead.y, bead.z)
    drawFigure(
      renderer,
      'bead',
      flatten([compose(at, about('y', now * 0.055 - bead.x * 0.16), { x: 1.15, y: 1.15, z: 1.15 })]),
      { owner: 2000 + index },
    )
    drawSprite3D(renderer, 'puff', {
      ...soft,
      position3D: at,
      billboard: 'camera',
      scale: 1.7,
      colour: '#ffdf4a',
      alpha: 0.3,
      order: 1,
    })
  }
  for (const [index, { path, s, way, brokenAt }] of game.crocks.entries()) {
    const at = nodeAt(paths[path]!, s).at
    if (!near(at.x)) continue
    if (brokenAt >= 0) {
      burst(
        renderer,
        { ...at, y: at.y + 0.7 },
        now - brokenAt,
        index * 7 + 3,
        ['#6d3590', '#fbf6e8', '#9a5ccc'],
        3000 + index * 20,
      )
      continue
    }
    const resting = (now + Math.floor(s)) % 150 < 34
    const step = resting ? 0 : now * 0.3
    const hop = Math.abs(Math.sin(step)) * 0.06
    const root = multiply(standing(path, s), facing(way))
    const matrices = posed(crockJoints, root, [
      about('x', Math.sin(step) * 0.12),
      about('z', 0.12 + Math.abs(Math.sin(step * 1.0 + 0.6)) * 0.2),
      about('z', Math.sin(step) * 0.7),
      about('z', -Math.sin(step) * 0.7),
    ])
    for (const matrix of matrices.slice(0, 2)) matrix[13]! += hop
    drawFigure(renderer, 'crock', flatten(matrices), { owner: 1000 + index })
  }
  for (const [index, lid] of game.lids.entries()) {
    if (!near(lid.x)) continue
    const at = lidAt(lid, now)
    if (lid.brokenAt >= 0) {
      burst(renderer, at, now - lid.brokenAt, index * 11 + 5, ['#149c9a', '#cff6ee'], 3400 + index * 20)
      continue
    }
    const flap = Math.sin(now * 0.55) * 0.55
    const root = compose(place3D(at.x, at.y, at.z), about('y', -Math.PI + 0.6))
    drawFigure(
      renderer,
      'lid',
      flatten(posed(lidJoints, root, [about('z', Math.sin(now / 19) * 0.12), about('x', -flap), about('x', flap)])),
      { owner: 1100 + index },
    )
  }
  for (const [index, { path, s, brokenAt }] of game.jars.entries()) {
    const { at } = nodeAt(paths[path]!, s)
    if (!near(at.x)) continue
    if (brokenAt < 0) drawFigure(renderer, 'jar', flatten([standing(path, s)]), { owner: 1200 + index })
    else
      burst(
        renderer,
        { ...at, y: at.y + 1.2 },
        now - brokenAt,
        index * 13 + 9,
        ['#2f63c4', '#fbf6e8', '#d27a55'],
        3600 + index * 20,
      )
  }
  for (const [index, { path, s, at }] of bellows.entries()) {
    if (!near(at.x)) continue
    const age = Math.abs(game.hero.at.x - at.x) < 26 ? ago(now, game.hero.thrownAt) : Infinity
    const push =
      age < 6
        ? 0.45 + age * 0.12
        : age < 50
          ? 1 + Math.cos((age - 6) * 0.35) * 0.3 * (1 - (age - 6) / 44)
          : 1 + Math.sin(now * 0.05) * 0.04
    drawFigure(
      renderer,
      'bellows',
      flatten(posed(bellowsJoints, standing(path, s), [still, still], { 1: { x: 1, y: push, z: 1 } })),
      { owner: 1300 + index },
    )
  }
  for (const { path, s, long } of slicks)
    for (let mark = 0; mark < 3; mark++) {
      const { at, up } = nodeAt(paths[path]!, s + (long * (mark + 0.5)) / 3)
      if (!near(at.x)) continue
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.22 - mark * 1.4)
      drawSprite3D(renderer, 'puff', {
        ...soft,
        position3D: place3D(at.x, at.y + up.y * 0.3, 0.2),
        billboard: 'camera',
        scale: 2.2,
        colour: '#59f0e2',
        alpha: 0.35 + pulse * 0.45,
        order: 1,
      })
    }
  for (const [index, { path, s, x }] of lamps.entries()) {
    if (index === 0 || !near(x) || index > game.lamp) continue
    const { at } = nodeAt(paths[path]!, s)
    flame(renderer, { x: at.x, y: at.y + 3.1, z: -2.4 }, now, 0.75, index)
  }
  if (near(kiln.at.x) && game.homeAt >= 0) drawKiln(renderer, now, now - game.homeAt)
}
/** The ember flies in, the mouth fills with fire, and smoke climbs from the chimney. */
function drawKiln(renderer: Renderer, now: number, age: number) {
  const { x, y } = kiln.at
  const mouth = { x: x + kilnAside, y: y + 0.9, z: kilnDeep + 8.4 }
  const fly = (age - 62) / 34
  if (fly > 0 && fly < 1)
    flame(
      renderer,
      { x: x + 0.8 + (mouth.x - x - 0.8) * fly, y: y + 2 + Math.sin(fly * Math.PI) * 3 - fly, z: mouth.z * fly },
      now,
      1,
      1,
    )
  const heat = clamp((age - 96) / 40)
  if (heat <= 0) return
  drawSprite3D(renderer, 'puff', {
    ...soft,
    position3D: place3D(mouth.x, mouth.y + 1.6, mouth.z + 0.4),
    billboard: 'camera',
    scale: 13 * heat,
    colour: '#ffab3d',
    alpha: 0.4 + Math.sin(now * 0.3) * 0.05,
    order: 2,
  })
  for (let one = 0; one < 9; one++)
    flame(
      renderer,
      { ...mouth, x: mouth.x + (one / 4 - 1) * 1.9, y: mouth.y + (one % 2) * 0.7 },
      now,
      (2.2 + (one % 3) * 0.5) * heat,
      one * 5,
    )
  for (let puff = 0; puff < 8; puff++) {
    const share = (now / 150 + puff / 8) % 1
    drawSprite3D(renderer, 'cloud', {
      ...soft,
      position3D: place3D(mouth.x + share * 5, y + 16.6 + share * 9, kilnDeep),
      billboard: 'camera',
      scale: (2 + share * 4) * heat,
      colour: '#fff3e2',
      alpha: 0.9 * (1 - share) * Math.min(1, share * 6),
      order: 1,
    })
  }
}
/** A few soft tongues of fire. */
function flame(renderer: Renderer, at: Vector3D, now: number, size: number, seed: number) {
  if (size <= 0) return
  for (let tongue = 0; tongue < 5; tongue++) {
    const share = (now / 34 + tongue / 5 + seed * 0.37) % 1
    drawSprite3D(renderer, 'puff', {
      ...soft,
      position3D: place3D(at.x + Math.sin(tongue * 2.2 + now * 0.09) * 0.12 * size, at.y + share * 0.9 * size, at.z),
      billboard: 'camera',
      scale: size * (1.05 - share * 0.75),
      colour: share < 0.3 ? '#fff6c0' : share < 0.65 ? '#ffc23c' : '#ff7a2c',
      alpha: 0.85 * (1 - share),
      order: 3,
    })
  }
}
