import { clamp, type Vector2D, type WorldQuery3D } from '@automataframework/core'
import { cameras3D, type CameraSettings3D } from '../camera-settings/settings.ts'
import { sceneCameras3D, sceneRails3D } from '../camera-scene/targets.ts'
import { createShoulderCamera3D, updateShoulderCamera3D, shoulderShot3D } from '../shoulder-camera/shoulder.ts'
import { createOrbitCamera3D, updateOrbitCamera3D, orbitShot3D } from '../orbit-camera/orbit.ts'
import { createRailCamera3D, updateRailCamera3D, railShot3D, type RailSettings3D } from '../rail-camera/camera.ts'
import { blendTicks3D, blendShot3D } from '../camera-blend/blend.ts'

type Input = Omit<Parameters<typeof updateShoulderCamera3D>[1], 'widen'> & { move: Vector2D }
type Scene = Parameters<typeof sceneCameras3D>[0]
type Entry = ReturnType<typeof sceneCameras3D>[number]
type Camera = ReturnType<typeof createCamera>
type Motion = 0 | 1 | 2

function shoulderSettings(settings: CameraSettings3D, overrides: Entry['settings']) {
  const { shoulder } = settings
  return {
    ...settings,
    shoulder: { ...shoulder, ...overrides, tiers: { ...shoulder.tiers, ...(overrides?.tiers as object) } },
  }
}

function orbitSettings(settings: CameraSettings3D, overrides: Entry['settings']) {
  return { ...settings, orbit: { ...settings.orbit, ...overrides } }
}

function createCamera(entry: Entry, rails: ReturnType<typeof sceneRails3D>, settings: CameraSettings3D) {
  const { id, priority, mode, settings: overrides } = entry
  const base = { id, priority }
  if (mode === 'rail') {
    const rail = rails.find((item) => item.id === entry.rail)
    if (!rail) throw new Error('Missing rail for ' + id)
    const options: RailSettings3D = { ...(entry.aim ? { aim: entry.aim } : {}), ...overrides }
    return { ...base, mode, rail, options, state: createRailCamera3D() } as const
  }
  if (mode === 'orbit') {
    const orbit = { ...overrides }
    if (overrides?.turnSpeed !== undefined) orbit.turnSpeed = cameras3D({ orbit: overrides }).orbit.turnSpeed
    return { ...base, mode, orbit, state: createOrbitCamera3D(orbitSettings(settings, orbit)) } as const
  }
  const shoulder = { ...overrides }
  return {
    ...base,
    mode: 'shoulder',
    shoulder,
    state: createShoulderCamera3D(shoulderSettings(settings, shoulder)),
  } as const
}

export type Cameras3D = ReturnType<typeof createCameras3D>
export function createCameras3D(scene: Scene, settings = cameras3D()) {
  const entries = sceneCameras3D(scene)
  const rails = sceneRails3D(scene)
  const initial = entries.find((entry) => entry.default && entry.mode)
  if (!initial) throw new Error('Missing default camera')
  const byId: Record<string, Camera> = Object.fromEntries(
    entries.filter((entry) => entry.mode).map((entry) => [entry.id, createCamera(entry, rails, settings)]),
  )
  const areas = entries.map(({ id, widen }) => ({ id, widen }))
  return {
    byId,
    areas,
    settings,
    fallback: initial.id,
    active: initial.id,
    forced: null as string | null,
    previous: null as string | null,
    blend: 0,
    ticks: 0,
    moveYaw: byId[initial.id]!.state.yaw,
    holding: false,
    widen: 0,
  }
}

function shot(camera: Camera, settings: CameraSettings3D, motion: Motion, widen: number) {
  if (camera.mode === 'shoulder')
    return shoulderShot3D(camera.state, shoulderSettings(settings, camera.shoulder), motion)
  const view =
    camera.mode === 'orbit'
      ? orbitShot3D(camera.state, orbitSettings(settings, camera.orbit), motion)
      : railShot3D(camera.state)
  if (!motion) view.fieldOfView = (view.fieldOfView ?? 50) + Math.min(widen, settings.shoulder.widenMost)
  return view
}

export function camerasShot3D(cameras: Cameras3D, settings = cameras.settings, motion: Motion = 0) {
  const { byId, active, previous, blend, ticks, widen } = cameras
  const current = shot(byId[active]!, settings, motion, widen)
  return previous === null
    ? current
    : blendShot3D(shot(byId[previous]!, settings, motion, widen), current, blend, ticks)
}

export function camerasMoveYaw3D(cameras: Cameras3D) {
  return cameras.moveYaw
}

export function updateCameras3D(
  cameras: Cameras3D,
  input: Input,
  query: WorldQuery3D | null,
  tick: number,
  settings = cameras.settings,
) {
  const ids = query?.areasAt(input.target.position3D) ?? []
  const { byId, forced } = cameras
  if (forced !== null && !Object.hasOwn(byId, forced)) throw new Error(`Camera "${forced}" does not exist.`)
  let selected: Camera | undefined
  for (const id of forced === null ? ids : [forced]) {
    if (!Object.hasOwn(byId, id)) continue
    const camera = byId[id]!
    if (!selected || camera.priority > selected.priority || (camera.priority === selected.priority && id < selected.id))
      selected = camera
  }
  const next = selected ?? byId[cameras.fallback]!
  const old = byId[cameras.active]!
  const changed = old !== next
  cameras.widen = cameras.areas.reduce(
    (largest, area) => (ids.includes(area.id) ? Math.max(largest, area.widen) : largest),
    0,
  )
  if (changed) {
    cameras.active = next.id
    cameras.previous = old.id
    cameras.blend = 0
    cameras.holding = true
    if (next.mode !== 'rail') {
      const { pitchLow, pitchHigh } =
        next.mode === 'orbit'
          ? orbitSettings(settings, next.orbit).orbit
          : shoulderSettings(settings, next.shoulder).shoulder
      next.state.yaw = old.state.yaw
      next.state.pitch = clamp(old.state.pitch, pitchLow, pitchHigh)
      next.state.center = null
      next.state.speed = { x: 0, y: 0 }
      if (next.mode === 'orbit') next.state.velocity3D = null
      else next.state.follow3D = null
    }
  }
  function advance(camera: Camera) {
    if (camera.mode === 'rail')
      updateRailCamera3D(camera.state, input, camera.rail, tick, {
        headHeight: settings.shoulder.headHeight,
        fieldOfView: settings.shoulder.fieldOfView,
        ...camera.options,
      })
    else if (camera.mode === 'orbit')
      updateOrbitCamera3D(camera.state, input, query, tick, orbitSettings(settings, camera.orbit))
    else
      updateShoulderCamera3D(
        camera.state,
        { ...input, widen: cameras.widen },
        query,
        tick,
        shoulderSettings(settings, camera.shoulder),
      )
  }
  advance(next)
  if (cameras.previous !== null) {
    const previous = byId[cameras.previous]!
    advance(previous)
    if (changed)
      cameras.ticks = blendTicks3D(shot(previous, settings, 0, 0), shot(next, settings, 0, 0), settings.blend)
    if (++cameras.blend >= cameras.ticks) {
      cameras.previous = null
      cameras.blend = 0
    }
  }
  const { x, y } = input.move
  if (x * x + y * y <= 0.1 * 0.1) cameras.holding = false
  if (!cameras.holding) cameras.moveYaw = next.state.yaw
}
