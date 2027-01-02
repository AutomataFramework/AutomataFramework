// Stands flat pictures up in the solid world.
import type { Renderer } from '@automataframework/core'
import { drawSprite3D } from '@automataframework/3d'
import { spread } from '../build/world.ts'
import { waterLine } from '../place.ts'
import { facingUs, view } from './view.ts'

/** The camera looks down, so an upright card looks short. Leaning it back by half of that keeps its height, and its feet stay put. */
const lean = 0.27
const back = { x: -Math.sin(lean / 2), y: 0, z: 0, w: Math.cos(lean / 2) }
const under = { x: Math.sin(lean / 2), y: 0, z: 0, w: Math.cos(lean / 2) }
export const flatOnGround = { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }

/** Cell size and the row the feet stand on. */
const cells: Record<string, readonly [number, number]> = {
  lampling: [48, 42],
  heron: [152, 150],
  peg: [96, 88],
  watcher: [64, 58],
  hare: [40, 35],
  moth: [64, 60],
  fruit: [20, 20],
  'other-oti': [64, 58],
  'oti-stilts': [96, 90],
  'oti-thimble': [32, 26],
  reed: [56, 56],
  tuft: [24, 24],
  pebble: [20, 19],
  straw: [28, 28],
  rust: [28, 28],
  fluff: [28, 24],
  keep: [32, 31],
  washing: [64, 58],
  leaves: [48, 30],
}
const oti = [64, 58] as const

export type Stand = {
  place: number
  x: number
  z: number
  high: number
  frame: number
  flip?: boolean
  scale?: number
  colour?: string
  casts?: boolean
  /** How much of it shows, from 0 to 1. */
  alpha?: number
  /** Straight up, like a wall. */
  upright?: boolean
  /** Out of focus. */
  soft?: boolean
}
/** Draws a picture with its feet on the ground, and once more upside down when there is water to show it. */
export function stand(renderer: Renderer, picture: string, spot: Stand, { wet = false, glow = false } = {}) {
  const [size, foot] = cells[picture] ?? oti
  const options = {
    frame: spot.frame,
    flipX: !!spot.flip,
    pivot: [0.5, foot / size] as const,
    pixelsPerUnit: 32,
    filter: spot.soft ? ('linear' as const) : ('nearest' as const),
    shading: 'lit' as const,
    castsShadow: spot.casts ?? true,
    scale: spot.scale ?? 1,
    ...(spot.colour && { colour: spot.colour }),
    ...(spot.alpha !== undefined && spot.alpha < 1 && { alpha: spot.alpha, cutout: 0 }),
  }
  const x = spot.place * spread + spot.x
  drawSprite3D(renderer, picture, {
    ...options,
    position3D: { x, y: spot.high, z: spot.z },
    ...(!spot.upright && { rotation3D: facingUs(back) }),
  })
  // What shines is the same picture again, a hair nearer, and no light or shadow touches it.
  if (glow)
    drawSprite3D(renderer, picture + '-glow', {
      ...options,
      colour: '#ffffff',
      shading: 'unlit',
      castsShadow: false,
      position3D: { x: x + view.sin * 0.012, y: spot.high + 0.004, z: spot.z + view.cos * 0.012 },
      rotation3D: facingUs(back),
    })
  if (!wet) return
  const mirrored = { ...options, castsShadow: false, flipY: true, rotation3D: facingUs(under) }
  const y = waterLine * 2 - spot.high
  drawSprite3D(renderer, picture, { ...mirrored, position3D: { x, y, z: spot.z } })
  if (glow)
    drawSprite3D(renderer, picture + '-glow', {
      ...mirrored,
      shading: 'unlit',
      position3D: { x: x + view.sin * 0.012, y, z: spot.z + view.cos * 0.012 },
    })
}
/** Which cell shows somebody who looks that way, from where the camera is. `each` is how many poses every way has. */
export const facing = (face: number, step: number, each = 8) => ({
  frame: (((Math.round(face - view.yaw / (Math.PI / 4)) % 8) + 8) % 8) * each + step,
})

/** Somebody's own outline, laid on the ground away from the light at `from`. */
export function castFrom(
  renderer: Renderer,
  picture: string,
  spot: Stand,
  from: { x: number; z: number },
  alpha: number,
) {
  const [size, foot] = cells[picture] ?? oti
  // Half the turn round the upright axis, after the picture is laid flat.
  const turn = Math.atan2(from.x - spot.x, from.z - spot.z) / 2
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  drawSprite3D(renderer, picture, {
    position3D: { x: spot.place * spread + spot.x, y: spot.high + 0.022, z: spot.z },
    rotation3D: { x: -Math.SQRT1_2 * cos, y: Math.SQRT1_2 * sin, z: Math.SQRT1_2 * sin, w: Math.SQRT1_2 * cos },
    frame: spot.frame,
    flipX: !!spot.flip,
    pivot: [0.5, foot / size],
    pixelsPerUnit: 32,
    filter: 'nearest',
    shading: 'unlit',
    cutout: 0,
    colour: '#02040c',
    alpha,
  })
}
/** The dark right under somebody. It is thickest where they touch the ground. */
export function shade(
  renderer: Renderer,
  spot: { place: number; x: number; z: number; high: number },
  size: number,
  alpha = 0.85,
) {
  drawSprite3D(renderer, 'shade', {
    position3D: { x: spot.place * spread + spot.x, y: spot.high + 0.016, z: spot.z },
    rotation3D: facingUs(flatOnGround),
    pixelsPerUnit: 32,
    scale: size,
    filter: 'nearest',
    shading: 'unlit',
    cutout: 0,
    alpha,
  })
}
