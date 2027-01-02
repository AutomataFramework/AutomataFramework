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
import { bellows, kiln, homecoming, kilnAside, kilnDeep, lamps, lidAt, slicks } from '../things.ts'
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
  const { winds, throws, lands } = homecoming
  const glow = (at: Vector3D, scale: number, colour: string, alpha: number, order = 2) =>
    drawSprite3D(renderer, 'puff', { ...soft, position3D: at, billboard: 'camera', scale, colour, alpha, order })
  if (age > winds - 24 && age < lands) {
    // She lifts the ember from her side, holds it high behind her, then it goes over in a slow arc.
    const lift = clamp((age - winds + 24) / 40)
    const fly = clamp((age - throws) / (lands - throws))
    const from = { x: x + 0.4 - lift * 0.35, y: y + 1.1 + lift * 1.6, z: 0.7 }
    const at = {
      x: from.x + (mouth.x - from.x) * fly,
      y: from.y + (mouth.y + 0.6 - from.y) * fly + Math.sin(fly * Math.PI) * 2.1,
      z: from.z + (mouth.z - from.z) * fly,
    }
    const ghosts = fly > 0 ? 7 : 0
    for (let ghost = ghosts; ghost > 0; ghost--) {
      const back = clamp(fly - ghost * 0.035)
      glow(
        place3D(
          from.x + (mouth.x - from.x) * back,
          from.y + (mouth.y + 0.6 - from.y) * back + Math.sin(back * Math.PI) * 2.1,
          from.z + (mouth.z - from.z) * back,
        ),
        1.1 - ghost * 0.11,
        '#ff8a24',
        0.5 - ghost * 0.05,
      )
    }
    flame(renderer, { ...at, y: at.y - 0.1 }, now, 0.5 + lift * 0.9, 1)
    // Strong enough to stand out against a white wall.
    glow(place3D(at.x, at.y + 0.2, at.z), 3 + Math.sin(now * 0.5) * 0.2, '#ff7a14', 0.75 * lift)
    glow(place3D(at.x, at.y + 0.2, at.z + 0.1), 1.5 * lift, '#ff5a0a', 0.95, 4)
    glow(place3D(at.x, at.y + 0.2, at.z + 0.2), 0.85 * lift, '#fff3b0', 1, 5)
  }
  const heat = clamp((age - lands) / 26)
  if (heat <= 0) return
  const flicker = Math.sin(now * 0.31) * 0.05 + Math.sin(now * 0.83) * 0.03
  const flash = clamp(1 - (age - lands) / 20)
  if (flash > 0) glow(place3D(mouth.x, mouth.y + 1.6, mouth.z + 0.6), 9 + (1 - flash) * 18, '#fff3c4', flash, 4)
  // Firelight on the arch, and spilling over the grass and the road.
  glow(place3D(mouth.x, mouth.y + 2, mouth.z + 0.5), 15 * heat, '#ffab3d', 0.42 + flicker)
  for (const [ahead, wide, alpha] of [
    [1.6, 12, 0.75],
    [4, 17, 0.5],
  ] as const)
    drawSprite3D(renderer, 'puff', {
      ...soft,
      position3D: place3D(mouth.x, y + 0.5, mouth.z + ahead),
      rotation3D: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      billboard: 'free',
      scale: wide * heat,
      colour: '#ff9a2e',
      alpha: alpha + flicker,
      order: 1,
    })
  glow(place3D(mouth.x, mouth.y + 0.5, mouth.z + 0.1), 7 * heat, '#ff6a12', 0.9)
  // Three rows of tongues, tall at the back and quick at the front.
  for (let one = 0; one < 21; one++) {
    const [row, along] = [one % 3, Math.floor(one / 3) / 3 - 1]
    const leap = 0.8 + 0.2 * Math.sin(now * (0.19 + row * 0.05) + one * 2.4) + 0.12 * Math.sin(now * 0.41 + one)
    const tall = (3.6 - row * 0.8) * (1 - along * along * 0.35) * leap * heat
    drawSprite3D(renderer, 'tongue', {
      ...soft,
      position3D: place3D(mouth.x + along * 2 + (row - 1) * 0.3, mouth.y - 0.75 + tall / 2, mouth.z + 0.1 + row * 0.12),
      billboard: 'camera',
      scale: tall,
      colour: ['#ff8a3c', '#ffb45a', '#ffffff'][row]!,
      alpha: 0.92,
      order: 2,
    })
  }
  for (let spark = 0; spark < 26; spark++) {
    const share = (now / 95 + spark * 0.618) % 1
    const wander = Math.sin(spark * 7.3 + share * 9)
    drawSprite3D(renderer, 'spark', {
      ...soft,
      position3D: place3D(
        mouth.x + Math.sin(spark * 12.9) * 2.2 + wander * share * 1.5,
        mouth.y + 0.6 + share * (6 + (spark % 5)),
        mouth.z + 0.8 + share * 2.5,
      ),
      billboard: 'camera',
      scale: 0.42 * (1 - share * 0.6) * heat,
      colour: spark % 3 ? '#ffc04a' : '#fff0a8',
      alpha: Math.min(1, share * 8) * (1 - share),
      order: 4,
    })
  }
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
