import {
  type Renderer,
  type Vector3D,
  angleOf,
  clamp,
  gameTick,
  secondsFromTicks,
  sine,
  yawQuaternion,
} from '@automataframework/core'
import { drawBox, drawCapsule, drawContactPool, drawFigure } from '@automataframework/3d'
import { pose } from '@automataframework/3d/scene'
import { type Listener, type Mood, type PlayView, at, songPlaces } from '../things.ts'
import { songAt } from './lamps.ts'

export const hero = 'automata-boy'
const owners = {
  player: 60001,
  listener: 3000,
  song: 3100,
  pebble: 3200,
  ripple: 3300,
  landing: 3400,
}
/** How each mood glows inside the horn, and how wide the horn opens. */
const moods: Record<Mood, { glow: string; flare: number }> = {
  stone: { glow: '#1d2230', flare: 0.72 },
  patrol: { glow: '#5fb7ff', flare: 0.9 },
  search: { glow: '#ffc24a', flare: 1.12 },
  listen: { glow: '#ffe9a8', flare: 1.35 },
  chase: { glow: '#ff4a3d', flare: 1.22 },
}
const robe = [
  { y: 0.2, width: 0.98, height: 0.4, depth: 0.9 },
  { y: 0.62, width: 0.82, height: 0.46, depth: 0.74 },
  { y: 1.06, width: 0.68, height: 0.44, depth: 0.58 },
  { y: 1.42, width: 0.8, height: 0.3, depth: 0.5 },
]

function drawListener(simulation: PlayView, renderer: Renderer, listener: Listener, index: number) {
  const { feet3D, facing3D, mood, walked } = listener
  const { glow, flare } = moods[mood]
  const owner = owners.listener + index
  const time = secondsFromTicks(gameTick(simulation))
  const rotation3D = yawQuaternion(angleOf(facing3D.x, facing3D.z))
  // A statue does not walk. It rocks from corner to corner.
  const rock = sine(walked * 5) * 0.05
  const sweep = mood === 'listen' ? sine(time * 2.4) * 0.5 : 0
  /** From the statue's own right, up and front into the yard. */
  function place(right: number, up: number, front: number): Vector3D {
    return at(
      feet3D.x + facing3D.z * right + facing3D.x * front,
      feet3D.y + up,
      feet3D.z - facing3D.x * right + facing3D.z * front,
    )
  }
  const stone = {
    material: 'stone',
    color: mood === 'stone' ? '#9aa0ad' : '#c3c9d6',
    rotation3D,
    owner,
  }
  for (const { y, width, height, depth } of robe)
    drawBox(renderer, {
      ...stone,
      position3D: place(rock * y, y, 0),
      scale3D: at(width, height, depth),
    })
  for (const side of [-0.47, 0.47])
    drawBox(renderer, {
      ...stone,
      position3D: place(side + rock, 1.12, 0.12),
      scale3D: at(0.2, 0.75, 0.24),
    })
  // The head is an ear trumpet: rings that widen towards the front.
  const turned = yawQuaternion(angleOf(facing3D.x, facing3D.z) + sweep)
  const ahead = angleOf(facing3D.x, facing3D.z) + sweep
  for (let ring = 0; ring < 5; ring += 1) {
    const size = (0.24 + ring * 0.115) * (1 + (flare - 1) * (ring / 4))
    const out = -0.18 + ring * 0.12
    drawBox(renderer, {
      ...stone,
      rotation3D: turned,
      position3D: at(
        feet3D.x + sine(ahead) * out,
        feet3D.y + 1.8 + ring * 0.02,
        feet3D.z + sine(ahead + Math.PI / 2) * out,
      ),
      scale3D: at(size, size, 0.13),
    })
  }
  const mouth = 0.44
  const size = 0.56 * flare
  drawBox(renderer, {
    rotation3D: turned,
    position3D: at(feet3D.x + sine(ahead) * mouth, feet3D.y + 1.88, feet3D.z + sine(ahead + Math.PI / 2) * mouth),
    scale3D: at(size * 0.78, size * 0.78, 0.05),
    shading: 'unlit',
    material: 'glow',
    color: glow,
    owner: owner + 10,
  })
  drawContactPool(renderer, { position3D: feet3D, radius: 1, strength: 0.85 })
}

function drawSongs(simulation: PlayView, renderer: Renderer) {
  for (const [index, song] of simulation.game.songs.entries()) {
    const position3D = songAt(simulation, song, index)
    const size = song.taken ? 0.09 : 0.2
    const { colour: color } = songPlaces[index]!
    const time = secondsFromTicks(gameTick(simulation))
    drawBox(renderer, {
      position3D,
      scale3D: at(size, size, size),
      rotation3D: yawQuaternion(time * 0.9 + index),
      shading: 'unlit',
      material: 'glow',
      color,
      owner: owners.song + index,
    })
    if (song.taken) continue
    drawContactPool(renderer, {
      position3D: song.position3D,
      radius: 0.5,
      strength: 0.5,
    })
    // Rings under a song show how far its hum has got, for anyone playing without sound.
    drawRing(
      renderer,
      song.position3D,
      0.35 + ((time * 0.6 + index * 0.2) % 1) * 0.9,
      color,
      owners.song + 10 + index,
      14,
    )
  }
}

function drawRing(
  renderer: Renderer,
  { x, y, z }: Vector3D,
  radius: number,
  color: string,
  owner: number,
  parts: number,
  fade = 1,
) {
  const long = clamp((radius * Math.PI * 2) / parts, 0.04, 1) * 0.55
  for (let part = 0; part < parts; part += 1) {
    const angle = (part * Math.PI * 2) / parts
    drawBox(renderer, {
      position3D: at(x + sine(angle) * radius, y + 0.05, z + sine(angle + Math.PI / 2) * radius),
      scale3D: at(long, 0.02, 0.05 * fade + 0.01),
      rotation3D: yawQuaternion(angle),
      shading: 'unlit',
      color,
      owner,
    })
  }
}

/** Place up and behind, then width, height, depth and colour of each fold, from the hem up. A capsule is two units tall. */
const cloak = [
  [0.6, 0.06, 0.72, 0.26, 0.52, '#8d2740'],
  [0.86, 0.05, 0.65, 0.3, 0.47, '#a02d48'],
  [1.14, 0.03, 0.59, 0.27, 0.42, '#b43551'],
  [1.36, 0.02, 0.6, 0.15, 0.4, '#c8415e'],
  [1.6, 0.05, 0.35, 0.18, 0.36, '#b43551'],
] as const

const ripples = { step: '#dfe8ff', pebble: '#ffe08a', gate: '#ff9f6b' }
function drawNoises(simulation: PlayView, renderer: Renderer) {
  const { noises, landing3D } = simulation.game
  const tick = gameTick(simulation)
  for (const [index, { position3D, loudness, kind, tick: made }] of noises.entries()) {
    const share = clamp((tick - made) / 36)
    if (share >= 1 || kind === 'gate') continue
    drawRing(
      renderer,
      position3D,
      loudness * (1 - (1 - share) ** 2),
      ripples[kind],
      owners.ripple + (index % 40),
      40,
      1 - share,
    )
  }
  if (landing3D) drawRing(renderer, landing3D, 0.32, '#ffe08a', owners.landing, 12)
}

/** A hooded cloak over the bare base figure. Its hem swings with the stride. */
function drawCloak({ game }: PlayView, renderer: Renderer) {
  const { feet3D, player, stride, speed } = game
  const { x: aheadX, z: aheadZ } = player.facing3D
  const yaw = angleOf(aheadX, aheadZ)
  // The base figure names no sockets to hang a cloak on, so the folds follow its lean by eye.
  const lean = clamp(speed / 4.3) * 0.36
  const swing = sine(stride * 6.6) * 0.07 * clamp(speed / 2)
  const cloth = {
    rotation3D: yawQuaternion(yaw + swing),
    owner: owners.player + 1,
  }
  const back = (out: number, up: number) => at(feet3D.x - aheadX * out, feet3D.y + up, feet3D.z - aheadZ * out)
  for (const [up, out, width, height, depth, color] of cloak)
    drawCapsule(renderer, {
      ...cloth,
      position3D: back(out - lean * (up - 0.7), up - lean * (up - 0.7) * 0.2),
      scale3D: at(width, height, depth),
      color,
    })
}

export function drawCast(simulation: PlayView, renderer: Renderer) {
  const { game } = simulation
  drawContactPool(renderer, {
    position3D: game.feet3D,
    radius: 0.55,
    strength: 0.7,
  })
  drawFigure(renderer, hero, simulation.query(pose)[0]!, {
    owner: owners.player,
  })
  drawCloak(simulation, renderer)
  for (const [index, listener] of game.listeners.entries()) drawListener(simulation, renderer, listener, index)
  drawSongs(simulation, renderer)
  drawNoises(simulation, renderer)
  for (const [index, { position3D }] of game.thrown.entries())
    drawCapsule(renderer, {
      position3D,
      scale3D: at(0.15, 0.07, 0.15),
      material: 'stone',
      color: '#ffffff',
      owner: owners.pebble + index,
    })
}
