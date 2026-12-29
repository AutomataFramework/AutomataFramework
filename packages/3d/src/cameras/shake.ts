import {
  type CameraShakeSample,
  type Renderer,
  type View,
  add3D,
  cameraShake,
  playerFieldOfView,
  cameraShakeLimits,
  clamp,
  clampLength2D,
  distance3D,
  scale3D,
} from '@automataframework/core'
import { stepSway } from './sway/state.ts'
import { strideWave, turnToward } from './angles.ts'
import { cameraAxes, focalLength3D, type Shot } from './camera.ts'

export const defaultShakeRoom = 0.3

export function shakenShot(shot: Shot, sample: CameraShakeSample, nearHalfDiagonal: number): Shot {
  const share = clamp(shot.shakeShare ?? 1)
  if (!share) return shot
  const { offset3D, kick3D, rotateRadians, rollRadians } = cameraShakeLimits
  const { across, up: vertical, kick2D, roll } = sample
  const { right, up, back } = cameraAxes(shot)
  const angle = roll * rollRadians * share
  if (shot.shakeMode === 'rotate') {
    const turn = clampLength2D({ x: across + kick2D.x, y: vertical + kick2D.y }, 1)
    const yaw = turn.x * rotateRadians * share
    const pitch = turn.y * rotateRadians * share
    const heading = turnToward(scale3D(back, -1), right, yaw)
    const turnedRight = turnToward(right, back, yaw)
    const forward = turnToward(heading, up, pitch)
    const turnedUp = turnToward(up, heading, -pitch)
    const reach = distance3D(shot.position3D, shot.target3D)
    return {
      ...shot,
      target3D: add3D(shot.position3D, scale3D(forward, reach)),
      up3D: turnToward(turnedUp, turnedRight, angle),
    }
  }
  const room = Math.max(0, (shot.shakeRoom ?? defaultShakeRoom) - nearHalfDiagonal)
  const shift = clampLength2D(
    {
      x: (across * offset3D.x + kick2D.x * kick3D) * share,
      y: (vertical * offset3D.y + kick2D.y * kick3D) * share,
    },
    room,
  )
  const offset = add3D(scale3D(right, shift.x), scale3D(up, shift.y))
  return {
    ...shot,
    position3D: add3D(shot.position3D, offset),
    target3D: add3D(shot.target3D, offset),
    up3D: turnToward(up, right, angle),
  }
}

function presented(renderer: Renderer, shot: Shot): Shot {
  const lens = shot.playerFieldOfView
  const degrees = lens && playerFieldOfView(renderer)
  if (lens && degrees !== undefined && shot.projection?.type !== 'orthographic') {
    const current = shot.projection?.fieldOfView ?? shot.fieldOfView ?? lens.base
    const fieldOfView = Math.min(80, lens.most, current + degrees - lens.base)
    shot = { ...shot, fieldOfView, ...(shot.projection && { projection: { type: 'perspective', fieldOfView } }) }
  }
  const sway = stepSway(renderer, shot.sway)
  if (!sway || !shot.sway) return shot
  const { bob, stridePhase } = shot.sway
  const wave = strideWave(stridePhase + 0.75)
  const step = sway.envelope * wave.vertical
  const across = bob.across * sway.envelope * wave.across
  const pitch = bob.nod * step + sway.nod
  const { right, up, back } = cameraAxes(shot)
  const position3D = add3D(shot.position3D, add3D(scale3D(up, bob.up * step), scale3D(right, across)))
  const reach = distance3D(shot.position3D, shot.target3D)
  const direction = turnToward(scale3D(back, -1), up, pitch)
  const up3D = turnToward(turnToward(up, back, pitch), right, sway.roll)
  return { ...shot, position3D, target3D: add3D(position3D, scale3D(direction, reach)), up3D }
}

export function drawnShotFor(
  renderer: Renderer,
  shot: Shot,
  [width, height]: readonly [number, number],
  frame: { card: boolean; photo: boolean; view?: View },
) {
  if (frame.card || frame.photo) {
    stepSway(renderer)
    return shot
  }
  shot = presented(renderer, shot)
  const sample = cameraShake(renderer)
  if (!sample) return shot
  const { view } = frame
  const across = view ? Math.max(width / 2 - view.left, view.right - width / 2) : width / 2
  const down = view ? Math.max(height / 2 - view.top, view.bottom - height / 2) : height / 2
  const halfHeight =
    shot.projection?.type === 'orthographic'
      ? shot.projection.height / 2
      : (shot.near ?? 0.1) / (2 * focalLength3D(1, shot.projection?.fieldOfView ?? shot.fieldOfView))
  const nearHalfDiagonal = (2 * halfHeight * Math.sqrt(across * across + down * down)) / height
  return shakenShot(shot, sample, nearHalfDiagonal)
}
