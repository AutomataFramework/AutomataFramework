import {
  distance3D,
  entitiesOf,
  sharedObject,
  shotStack,
  ticksFromSeconds,
  type Entity,
  type HandBack,
  type Json,
  type ShotStack,
  type Simulation,
  type SimulationView,
  type Subject,
  type WorldQuery3D,
} from '@automataframework/core'
import { camerasKind3D, type CameraSettings3D } from '../camera-content/settings.ts'
import { conflicting, type CameraRequest3D, type CameraRig3D, type CameraPose3D } from '../camera-content/requests.ts'
import { path3D, lastPlace } from '../camera-content/path.ts'
import { drive, destination, type Drive } from './drive.ts'
import { blendPose, fixedPose, progress } from './poses.ts'

type Rig = ShotStack<CameraRequest3D> & {
  current?: CameraRig3D
  tick?: number
  active?: string
  drives: Record<string, Drive>
  blend?: { from: CameraPose3D; elapsed: number; ticks: number; straight: boolean; glide: boolean }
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
export function releaseCamera3D(simulation: Simulation, id: string, back?: Omit<HandBack, 'release'>): void {
  const { state } = simulation.shared(cameraState3D)
  shotStack(state).release(id, back)
  delete state.drives[id]
}
export function cameraRig3D(simulation: Simulation, settings: string, query: WorldQuery3D | null = null): CameraRig3D {
  const { state } = simulation.shared(cameraState3D)
  const { tick } = simulation.state
  if (state.tick === tick && state.current?.id === settings) return state.current
  const active = shotStack(state).active()
  const id = active?.id ?? ''
  const request = active?.request ?? {}
  const config = simulation.content(camerasKind3D, settings) as CameraSettings3D
  const goal = destination(simulation, request, config)
  const from = state.current?.pose
  const start =
    from ?? fixedPose(simulation, config.fixed, config.projection ?? { type: 'perspective', fieldOfView: 50 })
  const control = (state.drives[id] ??= { start, elapsed: 0, value: 0, velocity: 0 })
  const end = drive(simulation, control, goal, query)
  if (state.active !== id) {
    const hand = state.back ?? request
    const cut =
      (!state.back && (request.orbit || (request.rail && 'ticks' in request.rail))) ||
      distance3D(start.position3D, end.position3D) > config.blend.cutDistance
    const ticks = hand.blendTicks ?? (cut ? 0 : ticksFromSeconds(config.blend.seconds))
    delete state.blend
    if (from && ticks > 0)
      state.blend = {
        from: structuredClone(from),
        elapsed: 0,
        ticks,
        glide: !state.back && !!request.shot,
        straight: hand.ease === 'straight',
      }
    delete state.back
  }
  const blend = state.blend
  let pose = end
  if (blend && ++blend.elapsed < blend.ticks)
    pose = blendPose(blend.from, end, progress(blend.elapsed, blend.ticks, blend.straight), blend.glide)
  else delete state.blend
  state.active = id
  state.tick = tick
  state.current = { id: settings, mode: goal.mode, pose }
  return state.current
}

/** Opacity by scene path, for the same material callbacks as the standalone cameras. */
export function cameraFades3D(simulation: Simulation | SimulationView): Readonly<Record<string, number>> {
  const { state } = simulation.shared(cameraState3D)
  const activeDrive = state.drives[state.active ?? '']
  return activeDrive?.orbit?.fades ?? activeDrive?.shoulder?.fades ?? activeDrive?.walls?.fades ?? {}
}
