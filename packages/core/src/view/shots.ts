import type { Entity, World } from 'koota'
import { entitiesOf } from '../snapshot/snapshot.ts'
import { gameTick, type Ticking } from '../numbers/timers.ts'
import { smoothStep } from '../numbers/numbers.ts'
import type { Json } from '../lib/json.ts'

/** Describes the transition when a shot relinquishes control. */
export type HandBack = { readonly release: true; readonly blendTicks?: number; readonly ease?: 'smooth' | 'straight' }

type Transition = Omit<HandBack, 'release'>
/** Tracks active shot requests and their return transition. */
export type ShotStack<Request> = {
  next: number
  runs?: Record<string, string>
  shots: { id: string; request: Request }[]
  back?: Transition
}

/**
 * Both rigs save the stack as data. A newer request wins a tie, even after a load.
 * @param state - Saved shot requests and transitions.
 */
export function shotStack<Request extends Transition & { priority?: number }>(state: ShotStack<Request>) {
  function active() {
    let best: (typeof state.shots)[number] | undefined
    for (const shot of state.shots)
      if (!best || (shot.request.priority ?? 0) >= (best.request.priority ?? 0)) best = shot
    return best
  }
  function check({ blendTicks = 0 }: Transition) {
    if (!Number.isSafeInteger(blendTicks) || blendTicks < 0) throw RangeError('Give a whole number of ticks to blend.')
  }
  return {
    active,
    take(request: Request) {
      check(request)
      const id = String(++state.next)
      state.shots.push({ id, request: structuredClone(request) })
      if (active()?.id === id) delete state.back
      return id
    },
    release(id: string, back: Transition = {}) {
      check(back)
      if (active()?.id === id) state.back = { ...back }
      state.shots = state.shots.filter((shot) => shot.id !== id)
    },
  }
}

/**
 * A run replaces only its own request. Its handle lives with the stack so a load restores both.
 * @param stack - Gets the stack for a simulation.
 * @param take - Activates a request.
 * @param releaseShot - Releases a shot.
 */
export function directShots<Context, Request>(
  stack: (simulation: Context) => ShotStack<Request>,
  take: (simulation: Context, request: Request) => string,
  releaseShot: (simulation: Context, id: string, back?: Transition) => void,
) {
  function release(simulation: Context, run: string, back?: Transition) {
    const state = stack(simulation)
    const key = 'run:' + run
    const id = state.runs?.[key]
    if (!id) return
    releaseShot(simulation, id, back)
    delete state.runs![key]
    if (!Object.keys(state.runs!).length) delete state.runs
  }
  return {
    use(simulation: Context, run: string, request: Request) {
      release(simulation, run, { blendTicks: 0 })
      const state = stack(simulation)
      const handles = (state.runs ??= {})
      handles['run:' + run] = take(simulation, request)
    },
    release,
  }
}

type Timing = { ticks: number; straight: boolean }
export type Blend = Timing & { start: number }
export type ShotRequest = Transition & { priority?: number }
export type RigState<Request, Pose, Travel extends Blend = Blend & { from: Pose }> = ShotStack<Request> & {
  current?: Pose
  tick?: number
  active?: string
  cut?: boolean
  blend?: Travel
}

type Remap<Request> = (request: Request, entityOf: (saved: unknown) => Entity | undefined) => Request
export type RigAdapter<Context, Request, Pose> = {
  /** The prior pose is available only on an unchanged shot outside a blend. */
  destination(simulation: Context, request: Request | undefined, previous: Pose | undefined): Pose
  between(from: Pose, to: Pose, share: number): Pose
  blend(request: Request | undefined): Timing
  remap?: Remap<Request>
}

export type StatefulAdapter<Context, Request, Pose, State, Travel extends Blend, Inputs extends unknown[]> = {
  open(saved?: State): State
  remap?: Remap<Request>
  frame(
    simulation: Context,
    state: State,
    active: ShotStack<Request>['shots'][number] | undefined,
    ...inputs: Inputs
  ): RigFrame<Pose, Travel> | undefined
}

type RigFrame<Pose, Travel extends Blend> = {
  id: string
  destination(previous: Pose | undefined): Pose
  blend(from: Pose, start: number): Travel | undefined
  between(blend: Travel, to: Pose, share: number): Pose
}

function resolveShot<Request, Pose, Travel extends Blend>(
  rig: RigState<Request, Pose, Travel>,
  tick: number,
  frame: RigFrame<Pose, Travel>,
) {
  const changed = rig.active !== frame.id
  const end = frame.destination(changed || rig.blend ? undefined : rig.current)
  if (changed) {
    delete rig.blend
    if (rig.current !== undefined) {
      const blend = frame.blend(rig.current, tick)
      if (blend) rig.blend = blend
    }
    delete rig.back
  }
  rig.active = frame.id
  rig.tick = tick
  const blend = rig.blend
  const elapsed = blend ? tick - blend.start + 1 : 0
  if (blend && elapsed < blend.ticks) {
    const share = elapsed / blend.ticks
    rig.current = frame.between(blend, end, blend.straight ? share : smoothStep(share))
  } else {
    delete rig.blend
    rig.current = end
  }
  return rig.current
}

export function createCameraRigState<
  Context extends { state: Ticking },
  Request extends ShotRequest,
  Pose,
  State extends RigState<Request, Pose, Travel>,
  Travel extends Blend,
  Inputs extends unknown[],
>(
  world: World,
  adapter: StatefulAdapter<Context, Request, Pose, State, Travel, Inputs>,
  saved: Json | undefined,
  stateOf: (simulation: Context) => State,
) {
  const { remap } = adapter
  function translate(state: State, loading: boolean) {
    if (!remap || !state.shots.length) return { ...state }
    let entities: Entity[] | undefined
    const entityOf = (value: unknown) => {
      if (typeof value !== 'number') return
      entities ??= entitiesOf(world)
      if (loading) return entities[value]
      const index = entities.indexOf(value as Entity)
      return index < 0 ? undefined : (index as Entity)
    }
    return { ...state, shots: state.shots.map(({ id, request }) => ({ id, request: remap(request, entityOf) })) }
  }
  const state = adapter.open(saved === undefined ? undefined : translate(saved as State, true))
  function save() {
    if (!state.next && state.current === undefined) return
    const data = translate(state, false)
    if (data.blend) data.blend = { ...data.blend }
    return data as Json
  }
  function resolve(simulation: Context, ...inputs: Inputs): Pose {
    const rig = stateOf(simulation)
    const frame = adapter.frame(simulation, rig, shotStack(rig).active(), ...inputs)
    return frame ? resolveShot(rig, gameTick(simulation), frame) : rig.current!
  }
  return { state, shots: state, resolve, save }
}

export function adaptShots<Context extends { state: Ticking }, Request extends ShotRequest, Pose>(
  adapter: RigAdapter<Context, Request, Pose>,
): StatefulAdapter<Context, Request, Pose, RigState<Request, Pose>, Blend & { from: Pose }, []> {
  return {
    open: (saved) => saved ?? { next: 0, shots: [] },
    ...(adapter.remap && { remap: adapter.remap }),
    frame(simulation, rig, active) {
      if (rig.tick === gameTick(simulation)) return
      const request = active?.request
      delete rig.cut
      return {
        id: active?.id ?? '',
        destination: (previous) => adapter.destination(simulation, request, previous),
        blend(from, start) {
          const transition = rig.back ?? request
          const defaults = adapter.blend(rig.back ? undefined : request)
          const ticks = transition?.blendTicks ?? defaults.ticks
          if (!(ticks > 0)) {
            rig.cut = true
            return
          }
          return {
            from: structuredClone(from),
            start,
            ticks,
            straight: transition?.ease ? transition.ease === 'straight' : defaults.straight,
          }
        },
        between: (blend, to, share) => adapter.between(blend.from, to, share),
      }
    },
  }
}
