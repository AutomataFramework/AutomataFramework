// The chase camera. The framework has none for something that flies, so this one trails the bird's own path,
// leans a little into its turns, opens its lens with speed and never leaves the canyon.
import { type Vector3D, clamp, cosine, normalize3D, sine } from '@automataframework/core'
import { locate, rockNear } from '../canyon.ts'
import { type Play, type PlayView, cruise, heading, turnTo } from './flight.ts'

export type Eye = {
  position3D: Vector3D
  yaw: number
  pitch: number
  lean: number
  /** How far behind the bird, in metres. */
  arm: number
  /** 0 at a cruise, 1 flat out. */
  rush: number
  s: number
  /** How far past the bird the lens looks, in metres. */
  ahead: number
}
const behind = 5.4
export const firstEye = (place: Vector3D, yaw: number): Eye => ({
  position3D: {
    x: place.x - sine(yaw) * 9,
    y: place.y + 3,
    z: place.z + cosine(yaw) * 9,
  },
  yaw,
  pitch: -0.1,
  lean: 0,
  arm: 9,
  rush: 0,
  s: 0,
  ahead: 13,
})
const towards = (from: number, to: number, share: number) => from + (to - from) * share

export function chase(simulation: Play) {
  const { game } = simulation
  const { eye, place3D: bird } = game
  const landing = game.homeAt >= 0
  eye.yaw += turnTo(eye.yaw, game.yaw) * (landing ? (game.settledAt < 0 ? 0.03 : 0) : 0.085)
  eye.pitch = towards(eye.pitch, landing ? -0.24 : clamp(game.pitch, -0.62, 0.6) * 0.78, 0.07)
  eye.lean = towards(eye.lean, landing ? 0 : game.bank * 0.36, 0.07)
  eye.rush = towards(eye.rush, clamp((game.speed - cruise) / 20), 0.05)
  // Once home, the camera drifts round the nest, with the great waterfall behind it.
  if (landing) eye.yaw += 0.0016
  eye.ahead = towards(eye.ahead, landing ? 0.6 : 13, 0.03)
  const arm = landing ? 6.2 : behind - eye.rush * 0.9 + (game.fellAt >= 0 ? 4 : 0)
  eye.arm = towards(eye.arm, arm, 0.04)
  const way = heading(eye.yaw, eye.pitch)
  const up = 1.95 + eye.rush * 0.15
  let reach = eye.arm
  let place = bird
  // Come in closer rather than pass through rock.
  for (let tries = 0; tries < 6; tries++) {
    place = {
      x: bird.x - way.x * reach,
      y: Math.max(bird.y - way.y * reach + up, 0.9),
      z: bird.z - way.z * reach,
    }
    const { s, d } = locate(place, game.s - reach)
    eye.s = s
    const { gap, out3D } = rockNear(place, s, d)
    if (gap > 1) break
    place = {
      x: place.x + out3D.x * (1 - gap),
      y: place.y + out3D.y * (1 - gap),
      z: place.z + out3D.z * (1 - gap),
    }
    if (gap > -0.6) break
    reach *= 0.8
  }
  // The path is already smooth. This takes the edge off a knock.
  const share = 0.5
  eye.position3D = {
    x: towards(eye.position3D.x, place.x, share),
    y: towards(eye.position3D.y, place.y, share),
    z: towards(eye.position3D.z, place.z, share),
  }
}
/** What the lens sees. `calm` keeps the horizon level and the lens still for people who ask for less motion. */
export function lens({ eye, place3D: bird }: Pick<PlayView['game'], 'eye' | 'place3D'>, aspect: number, calm: boolean) {
  const way = heading(eye.yaw, eye.pitch)
  // Look past the bird, so that it sits low in the picture and the canyon ahead has the room.
  const { ahead } = eye
  const target3D = {
    x: bird.x + way.x * ahead,
    y: bird.y + way.y * ahead + 0.7,
    z: bird.z + way.z * ahead,
  }
  const lean = calm ? 0 : eye.lean
  const right = { x: cosine(eye.yaw), y: 0, z: sine(eye.yaw) }
  const up3D = normalize3D({
    x: right.x * sine(lean),
    y: cosine(lean),
    z: right.z * sine(lean),
  })
  const wide = aspect < 0.8 ? 76 : aspect < 1.2 ? 66 : 58
  // On a tall, narrow screen the bird would be a speck, so the lens moves up behind it.
  const near = clamp(1.15 - aspect) * 0.55
  return {
    position3D: {
      x: towards(eye.position3D.x, bird.x, near),
      y: towards(eye.position3D.y, bird.y + 1, near),
      z: towards(eye.position3D.z, bird.z, near),
    },
    target3D,
    up3D,
    fieldOfView: wide + (calm ? 0 : eye.rush * 14),
    near: 0.25,
    far: 9000,
  }
}
