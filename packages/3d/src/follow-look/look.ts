import {
  clamp,
  decayVelocity,
  length2D,
  secondOrderAngleState,
  smoothStep,
  stepSecondOrderAngle,
  ticksFromSeconds,
  wrapAngle,
  type SecondOrderAngleState,
  type WorldQuery3D,
} from '@automataframework/core'
import type { CameraSettings } from '../camera-content/settings.ts'
import { helpTurn3D } from '../cameras/aim.ts'
import { shorterTurn, yaw } from '../cameras/angles.ts'
import { lookTurns } from '../cameras/look.ts'
import { drawn, radians, seconds, type FollowLookCamera, type FollowLookInput } from './state.ts'
import { followLookShot } from './shot.ts'

function turn(
  state: SecondOrderAngleState,
  target: number,
  direct: number,
  active: boolean,
  damping: number,
  look: CameraSettings['look'],
) {
  const start = { ...state, value: state.value + direct, previousTarget: state.previousTarget + direct }
  const next = stepSecondOrderAngle(start, target, look.response, seconds)
  if (!active) next.velocity = decayVelocity(next.velocity, damping, seconds)
  if (!active || target === state.previousTarget) {
    const error = wrapAngle(target - next.value)
    if (
      Math.abs(error) <= radians(look.settleAngle) &&
      (Math.abs(next.velocity) <= radians(look.stopSpeed) || error * wrapAngle(target - start.value) < 0)
    )
      return secondOrderAngleState(next.value + error)
  }
  return next
}

export function stepLook(
  camera: FollowLookCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings: CameraSettings,
) {
  const { mode, look: previous } = camera
  const { look, orbit, shoulder } = settings
  const { pitchLow, pitchHigh, pointerSmoothing } = settings[mode]
  const orbiting = mode === 'orbit'
  const rest = orbiting ? orbit.pitch : mode === 'shoulder' ? shoulder.restPitch : 0
  const disabled = orbiting && !orbit.playerTurns
  const lockYaw = disabled || (orbiting && orbit.lockYaw)
  const lockPitch = disabled || (orbiting && orbit.lockPitch)
  const assignedYaw = camera.yaw !== drawn(camera.yawState.value)
  const assignedPitch = camera.pitch !== drawn(camera.pitchState.value)
  let yawTarget = assignedYaw ? radians(camera.yaw) : camera.yawTarget
  let pitchTarget = assignedPitch ? radians(camera.pitch) : camera.pitchTarget
  let yawState = assignedYaw || lockYaw ? secondOrderAngleState(radians(camera.yaw)) : camera.yawState
  let pitchState = assignedPitch || lockPitch ? secondOrderAngleState(radians(camera.pitch)) : camera.pitchState
  let recenter = assignedYaw || assignedPitch || disabled ? null : camera.recenter
  const speed = { x: assignedYaw ? 0 : previous.stickSpeed, y: assignedPitch ? 0 : previous.verticalSpeed }
  const tuning = orbiting ? { ...look, stickSpeed: { x: orbit.turnSpeed, y: orbit.turnSpeed } } : look
  const { stick, drag, mouse } = lookTurns(speed, input.look, tuning, seconds)
  const assisting = length2D(input.look.stick) > look.stickDeadZone || drag.x || drag.y
  if (!disabled && assisting && camera.aimStrength && input.aimTargets?.length)
    helpTurn3D(
      camera,
      followLookShot(camera, settings, 1).position3D,
      input.target.body,
      input.aimTargets,
      query,
      stick,
      drag,
      settings.aimHelp,
      seconds,
    )
  const pointerX = drag.x + mouse.x
  const pointerY = drag.y + mouse.y
  const across = lockYaw ? 0 : stick.x + pointerX
  const up = lockPitch ? 0 : stick.y + pointerY
  const moving = length2D({ x: across, y: up }) > look.deadZone
  const hold = ticksFromSeconds(look.holdSeconds)
  if (assisting || mouse.x || mouse.y) recenter = null
  else if (!disabled && input.recenter && !recenter)
    recenter = { startTick: tick, fromYaw: camera.yaw, fromPitch: camera.pitch, endYaw: yaw(input.target.facing3D) }
  const activeUntil = recenter || disabled ? -1 : moving ? tick + hold : previous.activeUntil
  const active = tick <= activeUntil
  function filter(delta: number, last: number) {
    if (recenter || disabled) return 0
    if (moving) return delta
    return active ? last : decayVelocity(last, look.releaseDecay, seconds)
  }
  const startingRecenter = recenter && !camera.recenter
  const filtered = {
    across: filter(across, previous.across),
    up: filter(up, previous.up),
    activeUntil,
    stickSpeed: startingRecenter || lockYaw ? 0 : speed.x || 0,
    verticalSpeed: startingRecenter || lockPitch ? 0 : speed.y || 0,
  }
  if (recenter) {
    const progress = clamp((tick - recenter.startTick + 1) / Math.max(1, ticksFromSeconds(look.recenterSeconds)))
    const share = smoothStep(progress)
    if (!lockYaw) yawTarget = radians(recenter.fromYaw + shorterTurn(recenter.fromYaw, recenter.endYaw) * share)
    if (!lockPitch) pitchTarget = radians(recenter.fromPitch + (rest - recenter.fromPitch) * share)
    yawState = secondOrderAngleState(yawTarget)
    pitchState = secondOrderAngleState(pitchTarget)
    if (progress === 1) recenter = null
  } else {
    // Pointer displacement belongs to one tick, even when the activity filter holds it.
    const directX = pointerSmoothing || lockYaw ? 0 : radians(pointerX)
    const directY =
      pointerSmoothing || lockPitch
        ? 0
        : clamp(pitchTarget + radians(pointerY), radians(pitchLow), radians(pitchHigh)) - pitchTarget
    const yawDelta = moving ? filtered.across : pointerX
    const pitchDelta = moving ? filtered.up : pointerY
    yawTarget = lockYaw ? yawState.value : yawTarget + radians(yawDelta)
    if (!lockPitch && pitchDelta)
      pitchTarget = clamp(pitchTarget + radians(pitchDelta), radians(pitchLow), radians(pitchHigh))
    if (
      !lockPitch &&
      !active &&
      look.autoLevelSpeed &&
      tick - Math.max(0, activeUntil - hold) >= ticksFromSeconds(look.autoLevelDelay)
    ) {
      const amount = radians(look.autoLevelSpeed) * seconds
      pitchTarget += clamp(radians(rest) - pitchTarget, -amount, amount)
    }
    if (lockPitch) pitchTarget = pitchState.value
    yawState = turn(yawState, yawTarget, directX, active, look.releaseYawDamping, look)
    pitchState = turn(pitchState, pitchTarget, directY, active, look.releasePitchDamping, look)
    if (!lockPitch && (pitchDelta || pitchState.velocity)) {
      const bounded = clamp(pitchState.value, radians(pitchLow), radians(pitchHigh))
      if (bounded !== pitchState.value) pitchState = secondOrderAngleState(bounded)
    }
  }
  return {
    yaw: drawn(yawState.value),
    pitch: drawn(pitchState.value),
    yawState,
    pitchState,
    yawTarget,
    pitchTarget,
    look: filtered,
    recenter,
  }
}
