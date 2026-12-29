import {
  type Entity,
  type DeepReadonly,
  type Facing,
  type HandBack,
  type Json,
  type Rectangle,
  type Simulation,
  type SimulationView,
  type Subject,
  type ShotStack,
  type Vector2D,
  clamp,
  entitiesOf,
  findSubject,
  gameTick,
  lerp,
  lerp2D,
  sharedObject,
  directShots,
  shotStack,
  smoothStep,
} from '@automataframework/core'
import { type Camera2D, type Cameras2D, cameras2D } from '../scene/cameras.ts'

/** Describes a temporary camera shot, its target and blend into view. */
export type CameraRequest2D = {
  target?: Subject
  shot?: string | Camera2D
  blendTicks?: number
  ease?: 'smooth' | 'straight'
  priority?: number
}

type Blend = { from: Camera2D; start: number; ticks: number; straight: boolean }
type Rig = ShotStack<CameraRequest2D> & {
  current?: Camera2D
  tick?: number
  active?: string
  blend?: Blend
  cut?: boolean
}

// Koota handles belong to a live world. Saves use the same creation order as the entity snapshot.
function remap(rig: Rig, numberOf: (target: number) => number) {
  const shots = rig.shots.map(({ id, request }) => {
    const target = request.target
    if (typeof target !== 'number') return { id, request }
    return { id, request: { ...request, target: numberOf(target) as Subject } }
  })
  return { ...rig, shots }
}

function open(simulation: Simulation, saved?: Rig) {
  const list = () => entitiesOf(simulation.entities)
  const rig: Rig = saved ? remap(saved, (index) => list()[index] ?? -1) : { next: 0, shots: [] }
  return { rig, save: () => remap(rig, (entity) => list().indexOf(entity as Entity)) }
}

/** @internal */
export const cameraState2D = sharedObject('cameraRig2D', {
  create: (simulation) => open(simulation),
  save: ({ rig, save }) => (rig.current || rig.next ? (save() as Json) : undefined),
  load: (saved, simulation) => open(simulation, saved as Rig),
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
  return shotStack(simulation.shared(cameraState2D).rig).take(request)
}

/**
 * Returns control from a named camera request.
 * @param simulation - Simulation that owns the state.
 * @param id - Request to release.
 * @param back - Transition back to the previous shot.
 */
export function releaseCamera2D(simulation: Simulation, id: string, back?: Omit<HandBack, 'release'>): void {
  shotStack(simulation.shared(cameraState2D).rig).release(id, back)
}

function follow(settings: DeepReadonly<Cameras2D>, target: Vector2D, previous?: Vector2D): Camera2D {
  const { stillArea, smoothTicks } = settings.follow
  const move = (value: number, from: number | undefined, size = 0) => {
    if (from === undefined) return value
    const edge = clamp(from, value - size / 2, value + size / 2)
    return lerp(from, edge, 1 / Math.max(1, smoothTicks))
  }
  const x = move(target.x, previous?.x, stillArea?.width)
  const y = move(target.y, previous?.y, stillArea?.height)
  return { position2D: withinLimits({ x, y }, settings.limits), zoom: settings.zoom }
}

export function withinLimits(position: Vector2D, limits?: Rectangle): Vector2D {
  if (!limits) return position
  return {
    x: clamp(position.x, limits.left, limits.left + limits.width),
    y: clamp(position.y, limits.top, limits.top + limits.height),
  }
}

function destination(
  simulation: SimulationView | Simulation,
  settings: DeepReadonly<Cameras2D>,
  request?: CameraRequest2D,
  previous?: Camera2D,
) {
  const shot = request?.shot
  if (shot !== undefined) {
    const named = typeof shot === 'string' ? settings.shots.find((one) => one.id === shot) : shot
    if (!named) throw Error('No shot "' + shot + '" in "' + settings.id + '".')
    return { position2D: { ...named.position2D }, zoom: named.zoom }
  }
  const subject = request?.target ?? settings.follow.target
  const target = subject === -1 ? undefined : findSubject(simulation, subject)?.place
  if (!target) return previous ?? { position2D: { x: 0, y: 0 }, zoom: settings.zoom }
  return follow(settings, target, previous?.position2D)
}

/** @internal */
export function between(from: Camera2D, to: Camera2D, share: number) {
  return { position2D: lerp2D(from.position2D, to.position2D, share), zoom: lerp(from.zoom, to.zoom, share) }
}

/** Resolve the active 2D camera shot once per game tick.
 * @param simulation - Running game.
 * @param settings - Camera settings content id.
 * @example `cameraRig2D(simulation, 'follow')`
 */
export function cameraRig2D(simulation: Simulation, settings: string): DeepReadonly<Camera2D> {
  const { rig } = simulation.shared(cameraState2D)
  const tick = gameTick(simulation)
  if (rig.current && rig.tick === tick) return rig.current
  const active = shotStack(rig).active()
  const id = active?.id ?? ''
  const changed = rig.active !== id
  const config = simulation.content(cameras2D, settings)
  const end = destination(simulation, config, active?.request, changed || rig.blend ? undefined : rig.current)
  delete rig.cut
  if (changed) {
    const { blendTicks = 0, ease } = rig.back ?? active?.request ?? {}
    delete rig.back
    delete rig.blend
    if (!blendTicks && rig.active !== undefined) rig.cut = true
    if (rig.current && blendTicks)
      rig.blend = { from: rig.current, start: tick, ticks: blendTicks, straight: ease === 'straight' }
  }
  rig.active = id
  rig.tick = tick
  const blend = rig.blend
  if (!blend || tick - blend.start + 1 >= blend.ticks) {
    delete rig.blend
    rig.current = end
  } else {
    const share = (tick - blend.start + 1) / blend.ticks
    rig.current = between(blend.from, end, blend.straight ? share : smoothStep(share))
  }
  return rig.current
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
  return destination(simulation, simulation.content(cameras2D, settings))
}

export const cameraDirector2D = directShots<Simulation, CameraRequest2D>(
  (simulation) => simulation.shared(cameraState2D).rig,
  useCamera2D,
  releaseCamera2D,
)
/** Controls temporary 2D shots by run and releases them with a transition. */
export type CameraDirector2D = typeof cameraDirector2D
