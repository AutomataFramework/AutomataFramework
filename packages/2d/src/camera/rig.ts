import type { DeepReadonly, Facing, HandBack, Simulation, SimulationView, Subject } from '@automataframework/core'
import * as core from '@automataframework/core'
import { type Camera2D, cameras2D } from '../scene/cameras.ts'
import { follow, type Follow } from './follow.ts'

/** Describes a temporary camera shot, its target and blend into view. */
export type CameraRequest2D = {
  target?: Subject
  shot?: string | Camera2D
  blendTicks?: number
  ease?: 'smooth' | 'straight'
  priority?: number
}

type Rig = core.CameraRig<CameraRequest2D, Camera2D>['state'] & { follow?: Follow }
type Blend = NonNullable<Rig['blend']>

// A missing entity must not fall back to the default follow target after loading.
const missingTarget = -1 as core.Entity

/** @internal */
export const cameraState2D = core.createCameraRigState<CameraRequest2D, Camera2D, Rig, Blend, [string]>('cameraRig2D', {
  open: (saved) => saved ?? { next: 0, shots: [] },
  remap(request, entityOf) {
    return typeof request.target === 'number'
      ? { ...request, target: entityOf(request.target) ?? missingTarget }
      : request
  },
  frame(simulation, rig, active, settings) {
    if (rig.current && rig.tick === core.gameTick(simulation)) return
    const request = active?.request
    delete rig.cut
    return {
      id: active?.id ?? '',
      destination: (previous) => destination(simulation, settings, request, rig, previous),
      blend(from, start) {
        const { blendTicks: ticks, ease } = rig.back ?? request ?? {}
        if (ticks) return { from, start, ticks, straight: ease === 'straight' }
        rig.cut = true
      },
      between: (blend, to, share) => between(blend.from, to, share),
    }
  },
})

/** Request a 2D camera shot and return the id used to release it.
 * @param simulation - Running game.
 * @param request - Target, framing and transition settings.
 * @example `useCamera2D(simulation, { target: actor })`
 */
export function useCamera2D(simulation: Simulation, request: CameraRequest2D): string {
  const shot = request.shot
  if (typeof shot === 'object' && (!(shot.zoom > 0) || !Number.isFinite(shot.zoom)))
    throw RangeError('Give a shot a positive zoom.')
  return core.shotStack(simulation.shared(cameraState2D).rig).take(request)
}

/**
 * Returns control from a named camera request.
 * @param simulation - Simulation that owns the state.
 * @param id - Request to release.
 * @param back - Transition back to the previous shot.
 */
export function releaseCamera2D(simulation: Simulation, id: string, back?: Omit<HandBack, 'release'>): void {
  core.shotStack(simulation.shared(cameraState2D).rig).release(id, back)
}

function destination(
  simulation: SimulationView | Simulation,
  id: string,
  request?: CameraRequest2D,
  rig?: Rig,
  previous?: Camera2D,
) {
  const settings = simulation.content(cameras2D, id)
  const shot = request?.shot
  if (shot !== undefined) {
    const named = typeof shot === 'string' ? settings.shots.find((one) => one.id === shot) : shot
    if (!named) throw Error('No shot "' + shot + '" in "' + settings.id + '".')
    if (rig) delete rig.follow
    return { position2D: { ...named.position2D }, zoom: named.zoom }
  }
  const subject = request?.target ?? settings.follow.target
  const target = subject === missingTarget ? undefined : core.findSubject(simulation, subject)
  if (target) return follow(settings, target, rig, previous)
  if (rig) delete rig.follow
  return previous ?? { position2D: { x: 0, y: 0 }, zoom: settings.zoom }
}

/** @internal */
export function between(from: Camera2D, to: Camera2D, share: number) {
  return { position2D: core.lerp2D(from.position2D, to.position2D, share), zoom: core.lerp(from.zoom, to.zoom, share) }
}

/** Resolve the active 2D camera shot once per game tick.
 * @param simulation - Running game.
 * @param settings - Camera settings content id.
 * @example `cameraRig2D(simulation, 'follow')`
 */
export function cameraRig2D(simulation: Simulation, settings: string): DeepReadonly<Camera2D> {
  return simulation.shared(cameraState2D).resolve(simulation, settings)
}

/**
 * Reads the last resolved centre of the north-up 2D rig without drawing a frame.
 * @param simulation - Run or view holding the camera rig.
 */
export function cameraFacing2D(simulation: Simulation | SimulationView): Facing | undefined {
  const camera = simulation.shared(cameraState2D).rig.current
  return camera && { position2D: { ...camera.position2D }, degrees: 0 }
}

/** @internal */
export function cameraForFrame(simulation: SimulationView, settings?: string) {
  const { rig } = simulation.shared(cameraState2D)
  if (rig.current || !settings) return rig.current
  return destination(simulation, settings)
}

export const cameraDirector2D = core.directShots<Simulation, CameraRequest2D>(
  (simulation) => simulation.shared(cameraState2D).rig,
  useCamera2D,
  releaseCamera2D,
)
/** Controls temporary 2D shots by run and releases them with a transition. */
export type CameraDirector2D = typeof cameraDirector2D
