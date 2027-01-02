import {
  type Renderer,
  type Vector3D,
  add3D,
  cross,
  gameTick,
  length3D,
  motionLevel,
  normalize3D,
  scale3D,
  secondsFromTicks,
  subtract3D,
} from '@automataframework/core'
import { camera as drawCamera, clear3D } from '@automataframework/3d'
import { firstPersonShot, moveDirection } from '@automataframework/3d/scene'
import { facing, spin, turns } from '../build/mesh.ts'
import { headingOf } from '../rules/beam.ts'
import { heldThing, type PlayView, type Thing } from '../rules/state.ts'
import { at, beamHeight, dome, doors, doorways, flowers, hall, plates, rail } from '../rules/plan.ts'
import { cameraSettings } from '../rules/player.ts'
import { wakeTicks } from '../rules/works.ts'
import { oculus } from '../set/dome.ts'
import { noonShare } from './lamps.ts'
import { type Shown, pieceBox } from './pieces.ts'
import { pieces } from './props.ts'

const open = pieceBox(pieces)
const ease = (share: number) => share * share * (3 - 2 * share)
/** A mirror that faces along +z, turned so that its face looks along its own angle. */
const mirrorTurn = (turn: number) => facing(90 - turn * 22.5)

/** Lays a card along `ahead` from a place and turns its face to the eye. */
function strip(from: Vector3D, ahead: Vector3D, eye: Vector3D, long: number, wide: number) {
  const side = normalize3D(cross(ahead, subtract3D(eye, add3D(from, scale3D(ahead, long / 2)))))
  const face = cross(ahead, side)
  const matrix = new Float32Array(16)
  for (const [column, axis] of [scale3D(ahead, long), scale3D(side, wide), face, from].entries())
    matrix.set([axis.x, axis.y, axis.z, column === 3 ? 1 : 0], column * 4)
  return { matrix }
}

function drawThing(shown: Shown, { kind, shown: turn }: Thing, copy: number, position3D: Vector3D, scale = 1) {
  const size = at(scale, scale, scale)
  if (kind === 'mirror') {
    shown.draw('stand', copy, { position3D, scale3D: size })
    shown.draw('mirror', copy, {
      position3D: at(position3D.x, position3D.y + beamHeight * scale, position3D.z),
      rotation3D: mirrorTurn(turn),
      scale3D: size,
    })
  } else shown.draw(kind, copy, { position3D, scale3D: size })
}

function drawThings(simulation: PlayView, shown: Shown, eye: Vector3D) {
  const { game } = simulation
  const held = heldThing(game)
  for (const [copy, thing] of game.things.entries()) if (thing !== held) drawThing(shown, thing, copy, thing.position3D)
  if (!held) return
  // Carried low and to the right, and a little smaller than life so that it never fills the view.
  const { yaw, pitch } = game.camera
  const ahead = moveDirection({ x: 0, y: -1 }, yaw)
  const right = moveDirection({ x: 1, y: 0 }, yaw)
  const sway = Math.sin(game.stride * 4) * 0.012
  const stone = held.kind === 'stone'
  const far = stone ? 0.85 : 0.8
  const across = stone ? 0 : 0.3
  const low = (stone ? 0.72 : 1.05) - pitch * 0.004
  drawThing(
    shown,
    held,
    game.things.indexOf(held),
    at(
      eye.x + ahead.x * far + right.x * across,
      eye.y - low + sway + (stone ? 0 : 0.02),
      eye.z + ahead.z * far + right.z * across,
    ),
    stone ? 0.62 : 0.62,
  )
  if (game.aim?.clear) shown.draw('mark', 0, { position3D: game.aim.position3D }, { colour: '#ffd98a' })
}

function drawBeams(simulation: PlayView, shown: Shown, eye: Vector3D) {
  const { game } = simulation
  const time = secondsFromTicks(gameTick(simulation))
  for (const [copy, { from3D, to3D, heading }] of game.rays.entries()) {
    const ahead = headingOf(heading)
    const long = length3D(subtract3D(to3D, from3D))
    const straight = facing(-heading * 45)
    shown.draw(
      'core',
      0,
      {
        position3D: from3D,
        rotation3D: straight,
        scale3D: at(long, 0.0085, 0.0085),
      },
      { colour: '#fff6dc' },
    )
    const wide = 0.3 + Math.sin(time * 1.3 + copy) * 0.012
    shown.draw('halo', 0, strip(from3D, ahead, eye, long, wide), {
      colour: '#ffe0a0',
    })
    drawFlare(shown, add3D(to3D, scale3D(ahead, -0.03)), eye, 0.36, '#fff0cc')
  }
}

const sunward = normalize3D(at(0.65, -1, 0.25))
/** The dusty light under each window of the hall. */
function drawWindows(shown: Shown, eye: Vector3D) {
  for (const z of [-2.35, 2.65]) {
    // It starts under the sill. Over pale plaster its thin edges would look like a shadow.
    const from = add3D(at(hall.west + 0.05, 2.75, z), scale3D(sunward, 0.95))
    shown.draw('shaft', 0, strip(from, sunward, eye, 2.7, 1.5), {
      colour: '#fff0d2',
    })
  }
}

function drawFlare(shown: Shown, position3D: Vector3D, eye: Vector3D, size: number, colour: string) {
  const away = subtract3D(eye, position3D)
  const turn = (Math.atan2(away.x, away.z) * 180) / Math.PI
  const rise = (Math.atan2(away.y, Math.hypot(away.x, away.z)) * 180) / Math.PI
  shown.draw(
    'flare',
    0,
    {
      position3D: add3D(position3D, scale3D(normalize3D(away), 0.16)),
      rotation3D: turns(facing(turn), spin(at(1, 0, 0), -rise)),
      scale3D: at(size, size, size),
    },
    { colour },
  )
}

function drawWorks(simulation: PlayView, shown: Shown) {
  const { game } = simulation
  for (const [index, door] of game.doors.entries()) {
    const { x, z } = doors[index]!
    const slide = ease(door.open) * 0.86
    const heat = Math.min(1, door.lit / wakeTicks)
    const warm = door.woken ? 1 : heat
    if (door.open < 1) {
      shown.draw('leafLeft', index, { position3D: at(x - slide, 0, z) }, { glow: warm * 0.25 })
      shown.draw('leafRight', index, { position3D: at(x + slide, 0, z) }, { glow: warm * 0.25 })
    }
    if (door.open < 0.05)
      for (const [side, turn] of [
        [1, 0],
        [-1, 180],
      ] as const)
        shown.draw(
          'ember',
          0,
          {
            position3D: at(x, beamHeight, z + side * 0.09),
            rotation3D: facing(turn),
          },
          { colour: ember(warm) },
        )
  }
  for (const [index, { sunk, open: up }] of game.gates.entries()) {
    const { position3D, gate } = plates[index]!
    shown.draw('plate', index, {
      position3D: { ...position3D, y: 0.03 - sunk * 0.036 },
    })
    shown.draw('gate', index, {
      position3D: at(gate.x, ease(up) * 2.2, gate.z),
    })
  }
  const place = at(game.cart.x, 0, rail.z)
  shown.draw('cart', 0, { position3D: place })
  shown.draw('mirror', 9, {
    position3D: { ...place, y: beamHeight },
    rotation3D: mirrorTurn(rail.turn),
  })
  for (const [index, { lit }] of game.flowers.entries()) {
    const { position3D, heading } = flowers[index]!
    const ahead = headingOf(heading)
    shown.draw(
      'ember',
      0,
      {
        position3D: add3D(position3D, scale3D(ahead, -0.1)),
        rotation3D: facing(-90 - heading * 45),
      },
      { colour: ember(lit / 60) },
    )
  }
}

/** From a cold coal to white heat. */
function ember(heat: number) {
  const share = Math.min(1, Math.max(0, heat))
  const channel = (low: number, high: number) =>
    Math.round(low + (high - low) * share)
      .toString(16)
      .padStart(2, '0')
  return '#' + channel(58, 255) + channel(34, 232) + channel(18, 176)
}

function drawDial(simulation: PlayView, shown: Shown, eye: Vector3D) {
  const { game } = simulation
  const time = secondsFromTicks(gameTick(simulation))
  const woken = game.noonAt < 0 ? 0 : secondsFromTicks(gameTick(simulation) - game.noonAt)
  // Idle, the hoops lean apart and only just move. At noon they wind up and come to rest level with each other.
  const settle = ease(noonShare(simulation, 1, 6))
  const wind = woken ? 70 * woken * (1 - settle * 0.6) : 0
  const centre = at(dome.x, 4.35, dome.z)
  const lean = (angle: number) => angle * (1 - settle)
  const idle = time * 1.5
  shown.draw('outer', 0, {
    position3D: centre,
    rotation3D: turns(facing(idle + wind * 0.4), spin(at(1, 0, 0), 90 - lean(28))),
  })
  shown.draw('middle', 0, {
    position3D: centre,
    rotation3D: turns(facing(60 - idle * 1.4 - wind * 0.7), spin(at(1, 0, 0), 90 - lean(66))),
  })
  shown.draw('inner', 0, {
    position3D: centre,
    rotation3D: turns(facing(-40 + idle * 2 + wind), spin(at(1, 0, 0), 90 + lean(47))),
  })
  const glow = noonShare(simulation, 0, 3)
  shown.draw('sun', 0, { position3D: centre }, { glow: glow * 0.3 })
  if (glow) drawFlare(shown, centre, eye, 1 + glow * 3, '#fff0cc')
  const spread = ease(noonShare(simulation, 1.6, 4.4)) * 105
  for (let index = 0; index < 8; index += 1) {
    const angle = index * 45
    const turn = (angle * Math.PI) / 180
    const r = oculus.radius
    shown.draw('shutter', index, {
      position3D: at(dome.x + Math.cos(turn) * r, oculus.y - 0.06, dome.z + Math.sin(turn) * r),
      rotation3D: turns(facing(180 - angle), spin(at(0, 0, 1), -spread)),
    })
  }
  const light = noonShare(simulation, 2.2, 5)
  if (light) {
    const down = at(0, -1, 0)
    const from = at(dome.x, oculus.y, dome.z)
    shown.draw('shaft', 0, strip(from, down, eye, 8.5, 3.4 * light), {
      colour: '#ffc766',
    })
    shown.draw('shaft', 0, strip(from, down, eye, 8, 2 * light), {
      colour: '#ffe9b8',
    })
  }
}

export function show(simulation: PlayView, renderer: Renderer) {
  clear3D(renderer, '#9db9d8')
  const { camera } = simulation.game
  const shot = firstPersonShot(camera, cameraSettings, motionLevel(renderer))
  drawCamera(renderer, shot)
  const eye = shot.position3D
  const shown = open(renderer, eye, noonShare(simulation, 2.2, 5))
  drawWorks(simulation, shown)
  drawThings(simulation, shown, eye)
  drawDial(simulation, shown, eye)
  if (simulation.game.feet3D.z > doorways.court.north - 4) drawWindows(shown, eye)
  drawBeams(simulation, shown, eye)
}
