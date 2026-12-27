import {
  distance3D,
  entitiesOf,
  gameTick,
  sharedObject,
  directShots,
  shotStack,
  ticksFromSeconds,
  type Entity,
  type Facing,
  type HandBack,
  type Json,
  type ShotStack,
  type Simulation,
  type SimulationView,
  type Subject,
  type WorldQuery3D,
} from '@automataframework/core'
import { camerasKind, type CameraSettings } from '../camera-content/settings.ts'
import { conflicting, type CameraRequest3D, type CameraRig, type CameraPose } from '../camera-content/requests.ts'
import { path3D, lastPlace } from '../camera-content/path.ts'
import { drive, destination, type Drive } from './drive.ts'
import { blendPose, fixedPose, progress } from './poses.ts'

type Rig = ShotStack<CameraRequest3D> & {
  current?: CameraRig
  photo?: { request: string; paused: { id: string; since: number }[] }
  tick?: number
  active?: string
  drives: Record<string, Drive>
  blend?: { from: CameraPose; elapsed: number; ticks: number; straight: boolean; glide: boolean }
}
function remap(state: Rig, translate: (target: Entity) => number) {
  return {
    ...state,
    shots: state.shots.map(({ id, request }) => ({
      id,
      request:
        typeof request.target === 'number' ? { ...request, target: translate(request.target) as Subject } : request,
    })),
  }
}
function open(simulation: Simulation, saved?: Rig) {
  const entities = () => entitiesOf(simulation.entities)
  const state: Rig = saved ? remap(saved, (index) => entities()[index] ?? -1) : { next: 0, shots: [], drives: {} }
  return { state, save: () => remap(state, (entity) => entities().indexOf(entity)) }
}
export const cameraState3D = sharedObject('cameraRig3D', {
  create: (simulation) => open(simulation),
  load: (saved, simulation) => open(simulation, saved as Rig),
  save: ({ state, save }) => (state.next || state.current ? (save() as Json) : undefined),
})
/** Request a 3D camera shot and return the id used to release it.
 * @param simulation - Running game.
 * @param request - Target, camera movement and transition settings.
 * @example `useCamera3D(simulation, { target: guide })`
 */
export function useCamera3D(simulation: Simulation, request: CameraRequest3D): string {
  const error = conflicting(request)
  if (error) throw Error(error)
  const turn = request.orbit
  if (turn && (!turn.degrees || Math.abs(turn.degrees) > 720))
    throw RangeError('Turn between -720 and 720 degrees, excluding zero.')
  const ride = turn ?? request.rail
  if (ride && 'ticks' in ride && (!Number.isSafeInteger(ride.ticks) || ride.ticks <= 0))
    throw RangeError('Give a positive whole number of ticks.')
  if (request.rail) {
    const rail = request.rail
    const last = lastPlace(simulation.content(path3D, rail.id))
    for (const place of 'at' in rail ? [rail.at] : [rail.from, rail.to])
      if (typeof place === 'number' && (!Number.isFinite(place) || place < 0 || place > last))
        throw RangeError('Give a rail position between 0 and ' + last + '.')
  }
  return shotStack(simulation.shared(cameraState3D).state).take(request)
}
/**
 * Releases a named 3D camera request.
 * @param simulation - Simulation that owns the state.
 * @param id - Request to release.
 * @param back - Transition back to the previous view.
 */
export function releaseCamera3D(simulation: Simulation, id: string, back?: Omit<HandBack, 'release'>): void {
  const { state } = simulation.shared(cameraState3D)
  shotStack(state).release(id, back)
  delete state.drives[id]
}
/** Resolve the active 3D shot and its transitions for the current tick.
 * @param simulation - Running game.
 * @param settings - Camera settings content id.
 * @param query - Optional world queries for camera placement.
 * @example `cameraRig3D(simulation, 'orbit')`
 */
export function cameraRig3D(simulation: Simulation, settings: string, query: WorldQuery3D | null = null): CameraRig {
  const { state: rig } = simulation.shared(cameraState3D)
  const tick = gameTick(simulation)
  const active = shotStack(rig).active()
  const changedPhoto = rig.active !== active?.id && (rig.current?.mode === 'photo' || active?.request.mode === 'photo')
  if (!changedPhoto && rig.tick === tick && rig.current?.id === settings) return rig.current
  const request = active?.request ?? {}
  const config = simulation.content(camerasKind, settings) as CameraSettings
  const goal = destination(simulation, request, config, query)
  const id = active?.id ?? (goal.area ? 'area:' + goal.area : '')
  if (rig.active !== id && !active && rig.current?.mode !== 'photo') delete rig.drives[id]
  const from = rig.current?.pose
  const start =
    from ?? fixedPose(simulation, config.fixed, config.projection ?? { type: 'perspective', fieldOfView: 50 })
  const control = (rig.drives[id] ??= { start, elapsed: 0, value: 0, velocity: 0 })
  const end = drive(simulation, control, goal, query)
  if (goal.mode !== 'photo' && goal.mode !== 'shoulder' && end.projection.type === 'perspective' && goal.widen)
    end.projection = {
      ...end.projection,
      fieldOfView: end.projection.fieldOfView + Math.min(goal.widen, config.shoulder.widenMost),
    }
  if (rig.active !== id) {
    const hand = rig.back ?? request
    const cut =
      (!rig.back && (request.orbit || (request.rail && 'ticks' in request.rail))) ||
      distance3D(start.position3D, end.position3D) > config.blend.cutDistance
    const ticks = hand.blendTicks ?? (cut ? 0 : ticksFromSeconds(config.blend.seconds))
    delete rig.blend
    if (from && ticks > 0 && goal.mode !== 'photo')
      rig.blend = {
        from: structuredClone(from),
        elapsed: 0,
        ticks,
        glide: !rig.back && !!request.shot,
        straight: hand.ease === 'straight',
      }
    delete rig.back
  }
  const blend = rig.blend
  let pose = end
  if (blend && ++blend.elapsed < blend.ticks)
    pose = blendPose(blend.from, end, progress(blend.elapsed, blend.ticks, blend.straight), blend.glide)
  else delete rig.blend
  rig.active = id
  rig.tick = tick
  rig.current = { id: settings, mode: goal.mode, pose }
  return rig.current
}

/**
 * Reads the last resolved rig pose without drawing a frame. Negative z is north and positive x is east.
 * @param simulation - Run or view holding the camera rig.
 */
export function cameraFacing3D(simulation: Simulation | SimulationView): Facing | undefined {
  const pose = simulation.shared(cameraState3D).state.current?.pose
  if (!pose) return
  return { position2D: { x: pose.position3D.x, y: pose.position3D.z }, degrees: pose.yaw }
}

/**
 * Opacity by scene path, for the same material callbacks as the standalone cameras.
 * @param simulation - Simulation holding the camera rig.
 */
export function cameraFades(simulation: Simulation | SimulationView): Readonly<Record<string, number>> {
  const { state } = simulation.shared(cameraState3D)
  const activeDrive = state.drives[state.active ?? '']
  return activeDrive?.orbit?.fades ?? activeDrive?.shoulder?.fades ?? activeDrive?.walls?.fades ?? {}
}

export function cameraBlendTicks3D(simulation: Simulation) {
  const id = simulation.shared(cameraState3D).state.current?.id
  return id ? ticksFromSeconds(simulation.content(camerasKind, id).blend.seconds) : 0
}

export const cameraDirector3D = directShots<Simulation, CameraRequest3D>(
  (simulation) => simulation.shared(cameraState3D).state,
  useCamera3D,
  releaseCamera3D,
)
/** Controls temporary 3D shots by run and releases them with a transition. */
export type CameraDirector3D = typeof cameraDirector3D
