import {
  distance3D,
  createCameraRigState,
  gameTick,
  directShots,
  shotStack,
  ticksFromSeconds,
  type Facing,
  type HandBack,
  type ShotStack,
  type Simulation,
  type SimulationView,
  type Subject,
  type WorldQuery3D,
} from '@automataframework/core'
import { presentation } from '../camera-physical/schema.ts'
import { camerasKind, type CameraSettings } from '../camera-content/settings.ts'
import { conflicting, type CameraRequest3D, type CameraRig, type CameraPose } from '../camera-content/requests.ts'
import { path3D, lastPlace } from '../camera-content/path.ts'
import { drive, destination, type Drive } from './drive.ts'
import { blendPose, fixedPose } from './poses.ts'

type Blend = {
  from: CameraPose
  head?: NonNullable<Drive['head']>
  start: number
  ticks: number
  straight: boolean
  glide: boolean
  readonly elapsed: number
}
type Rig = ShotStack<CameraRequest3D> & {
  current?: CameraRig
  photo?: { request: string; paused: { id: string; since: number }[] }
  tick?: number
  active?: string
  drives: Record<string, Drive>
  blend?: Blend
}

function timed(rig: Rig, blend: Omit<Blend, 'elapsed'>): Blend {
  return Object.defineProperty(blend, 'elapsed', { get: () => rig.tick! - blend.start + 1, enumerable: false }) as Blend
}

export const cameraState3D = createCameraRigState<
  CameraRequest3D,
  CameraRig,
  Rig,
  Blend,
  [string, WorldQuery3D | null]
>('cameraRig3D', {
  open(rig = { next: 0, shots: [], drives: {} }) {
    if (rig.blend) {
      const { elapsed, ...blend } = rig.blend
      blend.start ??= rig.tick! - elapsed + 1
      rig.blend = timed(rig, blend)
    }
    return rig
  },
  remap(request, entityOf) {
    return typeof request.target === 'number'
      ? { ...request, target: (entityOf(request.target) ?? -1) as Subject }
      : request
  },
  frame(simulation, rig, active, settings, query) {
    const changedPhoto =
      rig.active !== active?.id && (rig.current?.mode === 'photo' || active?.request.mode === 'photo')
    if (!changedPhoto && rig.tick === gameTick(simulation) && rig.current?.id === settings) return
    const request = active?.request ?? {}
    const config = simulation.content(camerasKind, settings) as CameraSettings
    const previousDrive = rig.active === undefined ? undefined : rig.drives[rig.active]
    const goal = destination(simulation, request, config, query, previousDrive)
    const id = active?.id ?? (goal.area ? 'area:' + goal.area : '')
    if (rig.active !== id && !active && rig.current?.mode !== 'photo') delete rig.drives[id]
    const start =
      rig.current?.pose ??
      fixedPose(simulation, config.fixed, config.projection ?? { type: 'perspective', fieldOfView: 50 })
    const control = (rig.drives[id] ??= { start, elapsed: 0, value: 0, velocity: 0 })
    const outgoing = rig.active !== id ? previousDrive : undefined
    const end = drive(simulation, control, goal, query, outgoing)
    if (outgoing && goal.mode !== 'photo' && !rig.shots.some((shot) => shot.id === rig.active))
      delete rig.drives[rig.active!]
    if ((goal.mode === 'fixed' || goal.mode === 'rail') && end.projection.type === 'perspective' && goal.widen)
      end.projection = {
        ...end.projection,
        fieldOfView: end.projection.fieldOfView + Math.min(goal.widen, config.shoulder.widenMost),
      }
    return {
      id,
      destination: () => ({ id: settings, mode: goal.mode, pose: end, ...presentation(config) }),
      blend(previous, startTick) {
        if (goal.mode === 'photo') return
        const hand = rig.back ?? request
        const cut =
          (!rig.back && (request.orbit || (request.rail && 'ticks' in request.rail))) ||
          distance3D(previous.pose.position3D, end.position3D) > config.blend.cutDistance
        const ticks = hand.blendTicks ?? (cut ? 0 : ticksFromSeconds(config.blend.seconds))
        if (!(ticks > 0)) return
        return timed(rig, {
          from: structuredClone(previous.pose),
          ...(outgoing?.head && { head: structuredClone(outgoing.head) }),
          start: startTick,
          ticks,
          glide: !rig.back && !!request.shot,
          straight: hand.ease === 'straight',
        })
      },
      between: (blend, to, share) => ({ ...to, pose: blendPose(blend.from, to.pose, share, blend.glide) }),
    }
  },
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
  if (state.active !== id) delete state.drives[id]
}
/** Resolve the active 3D shot and its transitions for the current tick.
 * @param simulation - Running game.
 * @param settings - Camera settings content id.
 * @param query - Optional world queries for camera placement.
 * @example `cameraRig3D(simulation, 'orbit')`
 */
export function cameraRig3D(simulation: Simulation, settings: string, query: WorldQuery3D | null = null): CameraRig {
  return simulation.shared(cameraState3D).resolve(simulation, settings, query)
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
  return activeDrive?.camera?.fades ?? activeDrive?.walls?.fades ?? {}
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
