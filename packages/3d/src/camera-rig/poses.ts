import {
  add3D,
  lerp,
  normalize3D,
  secondsFromTicks,
  smoothStep,
  slerpQuaternions,
  stepSecondOrder,
  distance3D,
  dot,
  subtract3D,
  type Projection,
  type Simulation,
  type Vector3D,
} from '@automataframework/core'
import { forward as forwardVector, pitch, yaw } from '../cameras/angles.ts'
import { lastPlace, nearestOnPath, path3D, pathPoint3D } from '../camera-content/path.ts'
import type { CameraPose, CameraRail, CameraRequest3D, CameraShot } from '../camera-content/requests.ts'
import { runningScene } from '../camera-content/scene.ts'
import type { CameraSettings } from '../camera-content/settings.ts'
import { compose } from '../geometry/matrix.ts'
import { defaultShot3D, orientation, type Shot } from '../cameras/camera.ts'

export function pose(position3D: Vector3D, target3D: Vector3D, projection: Projection): CameraPose {
  const direction = subtract3D(target3D, position3D)
  return {
    position3D: { ...position3D },
    target3D: { ...target3D },
    projection: { ...projection },
    yaw: yaw(direction),
    pitch: pitch(direction),
  }
}

export function fixedPose(simulation: Simulation, shot: CameraShot | undefined, lens: Projection) {
  if (!shot) return pose(defaultShot3D.position3D, defaultShot3D.target3D, lens)
  const projection = shot.projection ?? lens
  if ('position3D' in shot) return pose(shot.position3D, shot.target3D, projection)
  const thing = runningScene(simulation)?.objects.find((item) => item.id === shot.object)
  if (!thing) throw Error('No camera object "' + shot.object + '".')
  const { world } = thing
  const position = { x: world[12]!, y: world[13]!, z: world[14]! }
  const direction = normalize3D({ x: -world[8]!, y: -world[9]!, z: -world[10]! })
  return pose(position, add3D(position, direction), projection)
}

export function progress(elapsed: number, ticks: number, straight: boolean) {
  const share = Math.min(1, elapsed / ticks)
  return straight ? share : smoothStep(share)
}
function mix(from: Vector3D, to: Vector3D, share: number) {
  return { x: lerp(from.x, to.x, share), y: lerp(from.y, to.y, share), z: lerp(from.z, to.z, share) }
}
export function blendPose(from: CameraPose & Shot, to: CameraPose & Shot, share: number, glide: boolean) {
  const position = mix(from.position3D, to.position3D, share)
  const start = orientation(from)
  const end = orientation(to)
  const identity = { x: 0, y: 0, z: 0, w: 1 }
  const basis = compose(position, slerpQuaternions(start ?? end ?? identity, end ?? start ?? identity, share))
  const first = forward(from)
  const last = forward(to)
  const direction = distance3D(first, last) < 1e-12 ? last : { x: -basis[8]!, y: -basis[9]!, z: -basis[10]! }
  // A scripted glide can interpolate its aim point while both views face the same half-space.
  const aim = glide && dot(first, last) > 0 ? mix(from.target3D, to.target3D, share) : undefined
  const a = from.projection,
    b = to.projection
  let projection = b
  if (a.type === 'perspective' && b.type === 'perspective')
    projection = { type: b.type, fieldOfView: lerp(a.fieldOfView, b.fieldOfView, share) }
  if (a.type === 'orthographic' && b.type === 'orthographic')
    projection = { type: b.type, height: lerp(a.height, b.height, share) }
  const target = aim && distance3D(aim, position) > 0 ? aim : add3D(position, direction)
  const mask = to.mask ?? from.mask
  const result = { ...to, ...pose(position, target, projection), ...(mask && { mask }) }
  if (from.up3D || to.up3D || basis[4]) result.up3D = { x: basis[4]!, y: basis[5]!, z: basis[6]! }
  return result
}

export function turnAround(start: CameraPose, orbit: NonNullable<CameraRequest3D['orbit']>, share: number) {
  const { centre3D, degrees } = orbit
  const { x, z } = subtract3D(start.position3D, centre3D)
  const right = forwardVector(degrees * share)
  const position = {
    x: centre3D.x - x * right.z - z * right.x,
    y: start.position3D.y,
    z: centre3D.z + x * right.x - z * right.z,
  }
  return pose(position, share === 1 ? centre3D : mix(start.target3D, centre3D, share), start.projection)
}

export const railFollow = { frequency: 2, dampingRatio: 1, initialResponse: 0.5 }

export function railPose(
  simulation: Simulation,
  rail: CameraRail,
  state: { value: number; velocity: number; previousTarget?: number; elapsed: number; start: CameraPose },
  target: Vector3D,
  straight: boolean,
  settings: CameraSettings,
  projection: Projection,
  camera?: string,
) {
  const path = simulation.content(path3D, rail.id)
  if ('at' in rail) {
    if (rail.at === 'follow')
      Object.assign(
        state,
        stepSecondOrder(
          { value: state.value, velocity: state.velocity, previousTarget: state.previousTarget ?? state.value },
          nearestOnPath(path, target),
          railFollow,
          secondsFromTicks(1),
        ),
      )
    else state.value = rail.at
  } else {
    state.value = lerp(rail.from ?? 0, rail.to ?? lastPlace(path), progress(state.elapsed, rail.ticks, straight))
  }
  const position = pathPoint3D(path, state.value)
  const raised = { ...target, y: target.y + (settings.rail?.headHeight ?? settings.shoulder.headHeight) }
  let aim = 'at' in rail ? raised : (rail.aim3D ?? state.start.target3D)
  if ('at' in rail && settings.rail?.aim === 'fixed') {
    const mark = camera ? fixedPose(simulation, { object: camera }, projection) : state.start
    aim = add3D(position, forward(mark))
  }
  return pose(position, aim, projection)
}

const forward = (shot: CameraPose) => normalize3D(subtract3D(shot.target3D, shot.position3D))
