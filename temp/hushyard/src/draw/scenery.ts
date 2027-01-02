import {
  type Renderer,
  clamp,
  gameTick,
  motionLevel,
  secondsFromTicks,
  sine,
  yawQuaternion,
} from '@automataframework/core'
import { drawBox, drawCapsule, drawPlane } from '@automataframework/3d'
import { gateHeight, gateRises } from '../songs.ts'
import { type PlayView, at, gate3D } from '../things.ts'
import { lanternPlaces } from './lamps.ts'

const iron = '#4a4f5c'
/** Outlines part at each owner, so every separate thing has its own number. */
const owners = {
  lantern: 2000,
  gate: 2100,
  water: 2200,
  spout: 2201,
  shrub: 2300,
  rim: 2400,
}

function drawLanterns(renderer: Renderer) {
  for (const [index, { x, y, z }] of lanternPlaces.entries()) {
    const owner = owners.lantern + index
    drawBox(renderer, {
      position3D: at(x, y, z),
      scale3D: at(0.17, 0.26, 0.17),
      material: 'glow',
      shading: 'unlit',
      color: '#ffc46b',
      owner,
    })
    for (const side of [-0.17, 0.17])
      drawBox(renderer, {
        position3D: at(x, y + side, z),
        scale3D: at(0.27, 0.05, 0.27),
        material: 'iron',
        color: iron,
        owner,
      })
  }
}

function drawGate(simulation: PlayView, renderer: Renderer) {
  const { openedAt } = simulation.game
  const share = openedAt < 0 ? 0 : clamp((gameTick(simulation) - openedAt) / gateRises)
  const lift = share * share * (gateHeight - 0.15)
  // A raised gate would show above its arch, so it shortens as it goes up.
  const height = gateHeight - lift
  for (let bar = 0; bar < 8; bar += 1)
    drawBox(renderer, {
      position3D: at(gate3D.x + 0.08, lift + height / 2, -0.94 + bar * 0.268),
      scale3D: at(0.055, height, 0.055),
      material: 'iron',
      color: iron,
      owner: owners.gate,
    })
  for (const rail of [0.25, 0.75])
    drawBox(renderer, {
      position3D: at(gate3D.x + 0.08, lift + height * rail, 0),
      scale3D: at(0.075, 0.075, 2),
      material: 'iron',
      color: iron,
      owner: owners.gate,
    })
}

function drawFountain(renderer: Renderer, time: number) {
  drawPlane(renderer, {
    position3D: at(0, 0.65 + sine(time * 1.4) * 0.008 + 0.08, 0),
    scale3D: at(2.35, 1, 2.35),
    color: '#3d6f96',
    owner: owners.water,
  })
  drawBox(renderer, {
    position3D: at(0, 0.95, 0),
    scale3D: at(0.42, 0.85, 0.42),
    material: 'stone',
    color: '#c9d2e4',
    owner: owners.spout,
  })
  drawBox(renderer, {
    position3D: at(0, 1.42, 0),
    scale3D: at(1.05, 0.12, 1.05),
    material: 'stone',
    color: '#c9d2e4',
    owner: owners.spout,
  })
  for (let drop = 0; drop < 16; drop += 1) {
    const angle = (drop * Math.PI) / 8
    const fall = (time * 1.6 + drop * 0.37) % 1
    const out = 0.5 + fall * 0.34
    drawBox(renderer, {
      position3D: at(Math.cos(angle) * out, 1.45 - fall * fall * 0.85, Math.sin(angle) * out),
      scale3D: at(0.035, 0.13, 0.035),
      shading: 'unlit',
      color: '#a9d4f2',
      owner: owners.water,
    })
  }
}

/** The court's wall material covers every edge of its holes, so the stone rims are laid on top. */
function drawRims(renderer: Renderer) {
  const stone = { material: 'stone', color: '#b9c2d6' }
  for (let side = 0; side < 8; side += 1) {
    const angle = (side * Math.PI) / 4
    const out = 1.7 * Math.cos(Math.PI / 8) - 0.06
    drawBox(renderer, {
      ...stone,
      position3D: at(Math.cos(angle) * out, 0.75, Math.sin(angle) * out),
      scale3D: at(0.34, 0.12, 1.42),
      rotation3D: yawQuaternion(-angle),
      owner: owners.rim,
    })
  }
  for (const middle of [-5, 5])
    for (const side of [-1, 1]) {
      const owner = owners.rim + 1 + Math.sign(middle)
      drawBox(renderer, {
        ...stone,
        position3D: at(middle, 0.74, 3.05 + side * 0.6),
        scale3D: at(3.34, 0.1, 0.22),
        owner,
      })
      drawBox(renderer, {
        ...stone,
        position3D: at(middle + side * 1.55, 0.74, 3.05),
        scale3D: at(0.22, 0.1, 1),
        owner,
      })
    }
}

const shrubs = [-5, 5].flatMap((middle, bed) =>
  Array.from({ length: 7 }, (_, index) => ({
    position3D: at(
      middle - 1.25 + index * 0.42,
      0.7 + ((index * 7 + bed) % 3) * 0.07,
      3.05 + (index % 2 ? 0.27 : -0.25),
    ),
    size: 0.62 + ((index * 5 + bed) % 4) * 0.1,
    color: ['#3f6f56', '#4d8060', '#35614f'][index % 3]!,
  })),
)

export function drawScenery(simulation: PlayView, renderer: Renderer) {
  const time = motionLevel(renderer) === 2 ? 0 : secondsFromTicks(gameTick(simulation))
  drawLanterns(renderer)
  drawGate(simulation, renderer)
  drawFountain(renderer, time)
  drawRims(renderer)
  for (const [index, { position3D, size, color }] of shrubs.entries())
    drawCapsule(renderer, {
      position3D: at(position3D.x, position3D.y + size * 0.3, position3D.z),
      scale3D: at(size, size * 0.62, size),
      color,
      owner: owners.shrub + index,
    })
}
