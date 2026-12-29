import {
  add3D,
  subtract3D,
  type Vector3D,
  findSubject,
  gameTick,
  wasPressed,
  type Simulation,
  type WorldQuery3D,
  type Projection,
} from '@automataframework/core'
import { clearView, type Walls } from './obstruction.ts'
import { resolveTarget } from './targets/index.ts'
import { readLook } from '../cameras/look.ts'
import type { CameraMode, CameraRequest3D, CameraPose } from '../camera-content/requests.ts'
import { overrideSettings } from '../camera-settings/overrides.ts'
import { cameras3D, type CameraSettings } from '../camera-content/settings.ts'
import { runningScene, sceneCameras } from '../camera-content/scene.ts'
import { aimTargets, fadeable } from '../cameras/targets.ts'
import {
  createFollowLookCamera,
  createFirstPersonCamera,
  stepFollowLookCamera,
  followLookShot,
  switchFollowLookMode,
  upgradeFollowLookCamera,
  type FollowLookCamera,
} from '../camera-modes/index.ts'
import { fixedPose, pose, progress, railPose, turnAround } from './poses.ts'

export type Drive = {
  start: CameraPose
  elapsed: number
  value: number
  velocity: number
  walls?: Walls
  previousTarget?: number
  camera?: FollowLookCamera
  previous3D?: Vector3D
  subject?: string
  firstPerson?: CameraSettings['firstPerson']
  head?: { subject: number; pivot3D: Vector3D; within?: number }
}
export function destination(
  simulation: Simulation,
  request: CameraRequest3D,
  settings: CameraSettings,
  query: WorldQuery3D | null,
  previous?: Drive,
) {
  const scene = runningScene(simulation)
  const cameras =
    scene &&
    (request.camera || query || !(request.mode || request.shot || request.rail || request.orbit || settings.mode))
      ? sceneCameras(scene)
      : []
  const subject = request.target ?? settings.target
  const tracked = resolveTarget(simulation, subject, previous?.previous3D, previous?.subject)
  const automatic = !(request.camera || request.mode || request.shot || request.rail || request.orbit)
  const at = tracked.found
    ? tracked.target.position3D
    : query && automatic && subject === undefined
      ? findSubject(simulation, 'player')?.place
      : undefined
  const areas = query && at && 'z' in at ? query.areasAt({ ...at, z: Number(at.z) }) : []
  const occupied = cameras.filter((item) => areas.includes(item.id))
  const widen = occupied.reduce((largest, item) => Math.max(largest, item.widen), 0)
  const selected = automatic
    ? occupied.filter((item) => item.mode).toSorted((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : 1))[0]
    : undefined
  const named = request.camera
    ? cameras.find((item) => item.id === request.camera)
    : (selected ??
      (!settings.mode && !request.shot && !request.rail && !request.orbit && !request.mode
        ? cameras.find((item) => item.default)
        : undefined))
  if (request.camera && !named?.mode) throw Error('No scene camera "' + request.camera + '".')
  const mode: CameraMode =
    named?.mode ??
    request.mode ??
    (request.rail ? 'rail' : request.orbit || request.shot ? 'fixed' : (settings.mode ?? 'orbit'))
  const overrides = named?.settings
  if (overrides) {
    const fields = mode === 'fixed' ? overrides : overrideSettings(settings[mode], overrides)
    settings = cameras3D({ ...settings, format: 4, [mode]: fields })
  }
  if (named?.projection) settings = { ...settings, projection: named.projection }
  if (named?.aim) settings = { ...settings, rail: { ...settings.rail, aim: named.aim } }
  const shot = request.shot ?? (named && mode === 'fixed' && !overrides ? { object: named.id } : settings.fixed)
  const path = named?.rail ?? settings.rail?.id
  const rail = request.rail ?? (path ? { id: path, at: 'follow' as const } : undefined)
  return { mode, settings, request, rail, shot, scene, named, area: selected?.id, widen, tracked }
}

export function drive(
  simulation: Simulation,
  state: Drive,
  goal: ReturnType<typeof destination>,
  query: WorldQuery3D | null,
  outgoing?: Drive,
) {
  const { mode, settings, request, rail, shot, scene } = goal
  if (mode === 'photo') return structuredClone(state.start)
  const straight = request.ease === 'straight'
  const previous = state.start.projection
  const lens = (fieldOfView: number): Projection =>
    settings.projection ?? settings[mode]?.projection ?? { type: 'perspective', fieldOfView }
  state.elapsed++
  if (request.orbit)
    return turnAround(state.start, request.orbit, progress(state.elapsed, request.orbit.ticks, straight))
  const { found, key, target } = goal.tracked
  const { position3D } = target
  function visible(view: CameraPose) {
    if (!found) return view
    const walls = (state.walls ??= { holds: {}, fades: {} })
    return clearView(view, walls, query, target, scene ? fadeable(scene) : [], settings.shoulder)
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
  const config =
    mode === 'orbit'
      ? {
          ...settings,
          orbit: {
            ...settings.orbit,
            playerTurns: settings.turns ?? settings.orbit.playerTurns,
            yaw: settings.yaw ?? settings.orbit.yaw,
            pitch: settings.pitch ?? settings.orbit.pitch,
          },
        }
      : settings
  const legacy = state as Drive & { orbit?: unknown; shoulder?: unknown }
  const saved = legacy.orbit ?? legacy.shoulder
  if (saved) {
    state.camera = upgradeFollowLookCamera(saved, config)
    delete legacy.orbit
    delete legacy.shoulder
  }
  const handoff = outgoing?.subject === key ? outgoing : undefined
  const old = handoff?.camera ? structuredClone(handoff.camera) : state.camera
  const camera = old
    ? switchFollowLookMode(old, mode, config)
    : mode === 'firstPerson'
      ? createFirstPersonCamera(config)
      : createFollowLookCamera(mode, config)
  if (!old) {
    camera.yaw = settings.yaw ?? camera.yaw
    camera.pitch = settings.pitch ?? camera.pitch
  }
  const locked = settings.turns === false
  const zero = { x: 0, y: 0 }
  const input = {
    target,
    widen: goal.widen,
    look: locked ? { stick: zero, drag: zero, mouse: zero } : readLook(simulation),
    recenter: !locked && wasPressed(simulation, 'recenter'),
    ...(scene && { fadeable: fadeable(scene), aimTargets: aimTargets(scene) }),
  }
  const last = state.previous3D
  state.subject = key
  state.previous3D = { ...position3D }
  state.camera = stepFollowLookCamera(simulation, camera, input, query, gameTick(simulation), config)
  const view = followLookShot(state.camera, config)
  if (mode === 'firstPerson') {
    if (goal.named?.settings) state.firstPerson = structuredClone(config.firstPerson)
    if (view.mask && target.subject >= 0)
      state.head = { subject: target.subject, pivot3D: view.mask.pivot3D, within: view.mask.within }
    else delete state.head
  } else if (handoff?.head || state.head) {
    const head = handoff?.head ?? state.head!
    const delta = subtract3D(position3D, handoff?.previous3D ?? last ?? position3D)
    state.head = { ...head, subject: target.subject, pivot3D: add3D(head.pivot3D, delta) }
  }
  const projection = settings.projection ?? settings[mode].projection
  return pose(
    view.position3D,
    view.target3D,
    projection?.type === 'orthographic' ? projection : { type: 'perspective', fieldOfView: view.fieldOfView! },
  )
}
