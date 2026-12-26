import {
  add3D,
  lerp,
  normalize3D,
  secondsFromTicks,
  smoothStep,
  springToward,
  subtract3D,
  type Projection,
  type Simulation,
  type Vector3D,
} from '@automataframework/core'
import { forward3D, pitch3D, yaw3D } from '../cameras/angles.ts'
import { lastPlace, nearestOnPath3D, path3D, pathPoint3D } from '../camera-content/path.ts'
import type { CameraPose3D, CameraRail3D, CameraRequest3D, CameraShot3D } from '../camera-content/requests.ts'
import { runningScene } from '../camera-content/scene.ts'
import type { CameraSettings3D } from '../camera-content/settings.ts'
import { defaultShot3D } from '../cameras/camera.ts'

export function pose(position3D: Vector3D, target3D: Vector3D, projection: Projection): CameraPose3D {
  const direction = subtract3D(target3D, position3D)
  return {
    position3D: { ...position3D },
    target3D: { ...target3D },
    projection: { ...projection },
    yaw: yaw3D(direction),
    pitch: pitch3D(direction),
  }
}

export function fixedPose(simulation: Simulation, shot: CameraShot3D | undefined, lens: Projection) {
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
export function blendPose(from: CameraPose3D, to: CameraPose3D, share: number, glide: boolean) {
  const position = mix(from.position3D, to.position3D, share)
  const direction = normalize3D(mix(forward(from), forward(to), share))
  const a = from.projection,
    b = to.projection
  let projection = b
  if (a.type === 'perspective' && b.type === 'perspective')
    projection = { type: b.type, fieldOfView: lerp(a.fieldOfView, b.fieldOfView, share) }
  if (a.type === 'orthographic' && b.type === 'orthographic')
    projection = { type: b.type, height: lerp(a.height, b.height, share) }
  return pose(position, glide ? mix(from.target3D, to.target3D, share) : add3D(position, direction), projection)
}

export function turnAround(start: CameraPose3D, orbit: NonNullable<CameraRequest3D['orbit']>, share: number) {
  const { centre3D, degrees } = orbit
  const { x, z } = subtract3D(start.position3D, centre3D)
  const right = forward3D(degrees * share)
  const position = {
    x: centre3D.x - x * right.z - z * right.x,
    y: start.position3D.y,
    z: centre3D.z + x * right.x - z * right.z,
  }
  return pose(position, share === 1 ? centre3D : mix(start.target3D, centre3D, share), start.projection)
}

export function railPose(
  simulation: Simulation,
  rail: CameraRail3D,
  state: { value: number; velocity: number; elapsed: number; start: CameraPose3D },
  target: Vector3D,
  straight: boolean,
  settings: CameraSettings3D,
  projection: Projection,
  camera?: string,
) {
  const path = simulation.content(path3D, rail.id)
  if ('at' in rail) {
    if (rail.at === 'follow')
      springToward(state, nearestOnPath3D(path, target), { speed: 1.5, bounce: 0 }, secondsFromTicks(1))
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

const forward = (shot: CameraPose3D) => normalize3D(subtract3D(shot.target3D, shot.position3D))
