import {
  add3D,
  findSubject,
  wasPressed,
  type Simulation,
  type WorldQuery3D,
  type Projection,
} from '@automataframework/core'
import { clearView, type Walls } from './obstruction.ts'
import { forward3D } from '../cameras/angles.ts'
import { readLook3D } from '../cameras/look.ts'
import type { CameraMode3D, CameraRequest3D, CameraPose3D } from '../camera-content/requests.ts'
import { cameras3D, type CameraSettings3D } from '../camera-content/settings.ts'
import { runningScene, sceneCameras3D } from '../camera-content/scene.ts'
import { aimTargets3D, fadeable3D } from '../cameras/targets.ts'
import { createOrbitCamera3D, updateOrbitCamera3D, orbitShot3D, type OrbitCamera3D } from '../camera-modes/orbit.ts'
import {
  createShoulderCamera3D,
  updateShoulderCamera3D,
  shoulderShot3D,
  turnShoulder,
  type ShoulderCamera3D,
} from '../camera-modes/shoulder.ts'
import { fixedPose, pose, progress, railPose, turnAround } from './poses.ts'

export type Drive = {
  start: CameraPose3D
  elapsed: number
  value: number
  velocity: number
  walls?: Walls
  orbit?: OrbitCamera3D
  shoulder?: ShoulderCamera3D
}
export function destination(simulation: Simulation, request: CameraRequest3D, settings: CameraSettings3D) {
  const scene = runningScene(simulation)
  const cameras =
    scene && (request.camera || !(request.mode || request.shot || request.rail || request.orbit || settings.mode))
      ? sceneCameras3D(scene)
      : []
  const named = request.camera
    ? cameras.find((item) => item.id === request.camera)
    : cameras.find((item) => item.default)
  if (request.camera && !named?.mode) throw Error('No scene camera "' + request.camera + '".')
  const mode: CameraMode3D =
    named?.mode ??
    request.mode ??
    (request.rail ? 'rail' : request.orbit || request.shot ? 'fixed' : (settings.mode ?? 'orbit'))
  const overrides = named?.settings
  if (overrides)
    settings = cameras3D({
      ...settings,
      format: 3,
      [mode]: mode === 'fixed' ? overrides : { ...settings[mode], ...overrides },
    })
  if (named?.projection) settings = { ...settings, projection: named.projection }
  if (named?.aim) settings = { ...settings, rail: { ...settings.rail, aim: named.aim } }
  const shot = request.shot ?? (named && mode === 'fixed' && !overrides ? { object: named.id } : settings.fixed)
  const path = named?.rail ?? settings.rail?.id
  const rail = request.rail ?? (path ? { id: path, at: 'follow' as const } : undefined)
  return { mode, settings, request, rail, shot, scene, named }
}

export function drive(
  simulation: Simulation,
  state: Drive,
  goal: ReturnType<typeof destination>,
  query: WorldQuery3D | null,
) {
  const { mode, settings, request, rail, shot, scene } = goal
  const straight = request.ease === 'straight'
  const previous = state.start.projection
  const lens = (fieldOfView: number): Projection =>
    settings.projection ?? settings[mode]?.projection ?? { type: 'perspective', fieldOfView }
  state.elapsed++
  if (request.orbit)
    return turnAround(state.start, request.orbit, progress(state.elapsed, request.orbit.ticks, straight))
  const subject = request.target ?? settings.target
  const found = subject === undefined || subject === -1 ? undefined : findSubject(simulation, subject)
  const zero = { x: 0, y: 0, z: 0 }
  const position3D = found && 'z' in found.place ? found.place : zero
  function visible(view: CameraPose3D) {
    if (!found) return view
    const walls = (state.walls ??= { holds: {}, fades: {} })
    return clearView(
      view,
      walls,
      query,
      { position3D, body: String(subject) },
      scene ? fadeable3D(scene) : [],
      settings.shoulder,
    )
  }
  if (mode === 'fixed') return visible(fixedPose(simulation, shot, request.shot ? previous : lens(50)))
  if (mode === 'rail') {
    if (!rail) throw Error('Name a path3D for the rail camera.')
    return visible(
      railPose(
        simulation,
        rail,
        state,
        position3D,
        straight,
        settings,
        request.rail ? previous : lens(settings.rail?.fieldOfView ?? 52),
        goal.named?.id,
      ),
    )
  }
  const target = {
    position3D,
    body: String(subject ?? ''),
    facing3D: forward3D(0),
    velocity3D: zero,
    grounded: true,
    landed: 0,
  }
  const input = {
    target,
    look: readLook3D(simulation),
    recenter: wasPressed(simulation, 'recenter'),
    ...(scene && { fadeable: fadeable3D(scene), aimTargets: aimTargets3D(scene) }),
  }
  const tick = simulation.state.tick
  if (mode === 'orbit') {
    const orbit = {
      ...settings.orbit,
      playerTurns: settings.turns ?? settings.orbit.playerTurns,
      yaw: settings.yaw ?? settings.orbit.yaw,
      pitch: settings.pitch === undefined ? settings.orbit.pitch : -settings.pitch,
    }
    const config = { ...settings, orbit }
    const camera = (state.orbit ??= createOrbitCamera3D(config))
    updateOrbitCamera3D(simulation, camera, input, query, tick, config)
    const view = orbitShot3D(camera, config)
    return {
      ...pose(view.position3D, view.target3D, lens(view.fieldOfView!)),
      yaw: camera.yaw,
      pitch: settings.pitch === undefined ? camera.pitch : -camera.pitch,
    }
  }
  const camera = (state.shoulder ??= {
    ...createShoulderCamera3D(settings),
    yaw: settings.yaw ?? 0,
    pitch: settings.pitch ?? settings.shoulder.restPitch,
  })
  if (settings.turns === false) {
    input.look = { stick: zero, drag: zero, mouse: zero }
    input.recenter = false
  }
  if (mode === 'firstPerson') {
    turnShoulder(camera, input, tick, settings, query)
    const eye = { ...position3D, y: position3D.y + (settings.firstPerson?.headHeight ?? settings.shoulder.headHeight) }
    return {
      position3D: eye,
      target3D: add3D(eye, forward3D(camera.yaw, camera.pitch)),
      projection: { ...lens(settings.firstPerson?.fieldOfView ?? 52) },
      yaw: camera.yaw,
      pitch: camera.pitch,
    }
  }
  updateShoulderCamera3D(simulation, camera, input, query, tick, settings)
  const view = shoulderShot3D(camera, settings)
  return { ...pose(view.position3D, view.target3D, lens(view.fieldOfView!)), yaw: camera.yaw, pitch: camera.pitch }
}
