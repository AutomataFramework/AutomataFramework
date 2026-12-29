import type { Entity, World } from 'koota'
import { entitiesOf } from '../snapshot/snapshot.ts'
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

export type Remap<Request> = (request: Request, entityOf: (saved: unknown) => Entity | undefined) => Request
export type RigAdapter<Context, Request, Pose> = {
  destination(simulation: Context, request: Request | undefined, previous: Pose | undefined): Pose
  between(from: Pose, to: Pose, share: number): Pose
  blend(request: Request | undefined): Timing
}

export type RigFrame<Pose, Travel extends Blend> = {
  id: string
  destination(previous: Pose | undefined): Pose
  blend(from: Pose, start: number): Travel | undefined
  between(blend: Travel, to: Pose, share: number): Pose
}

export function resolveShot<Request, Pose, Travel extends Blend>(
  state: RigState<Request, Pose, Travel>,
  tick: number,
  frame: RigFrame<Pose, Travel>,
) {
  const changed = state.active !== frame.id
  const end = frame.destination(changed || state.blend ? undefined : state.current)
  if (changed) {
    delete state.blend
    if (state.current !== undefined) {
      const blend = frame.blend(state.current, tick - 1)
      if (blend) state.blend = blend
    }
    delete state.back
  }
  state.active = frame.id
  state.tick = tick
  const blend = state.blend
  if (blend && tick - blend.start < blend.ticks) {
    const share = (tick - blend.start) / blend.ticks
    state.current = frame.between(blend, end, blend.straight ? share : smoothStep(share))
  } else {
    delete state.blend
    state.current = end
  }
  return state.current
}

export function openShots<Request, State extends RigState<Request, unknown, Blend>>(
  world: World,
  open: (saved?: State) => State,
  saved: Json | undefined,
  remap?: Remap<Request>,
) {
  function translate(state: State, loading: boolean) {
    if (!remap || !state.shots.length) return { ...state }
    let entities: Entity[] | undefined
    const entityOf = (value: unknown) => {
      if (typeof value !== 'number') return
      entities ??= entitiesOf(world)
      return loading ? entities[value] : (entities.indexOf(value as Entity) as Entity)
    }
    return { ...state, shots: state.shots.map(({ id, request }) => ({ id, request: remap(request, entityOf) })) }
  }
  const state = open(saved === undefined ? undefined : translate(saved as State, true))
  function save() {
    if (!state.next && state.current === undefined) return
    const data = translate(state, false)
    if (data.blend) data.blend = { ...data.blend }
    return data as Json
  }
  return { state, save }
}

export function simpleFrame<Context, Request extends ShotRequest, Pose>(
  simulation: Context,
  state: RigState<Request, Pose>,
  adapter: RigAdapter<Context, Request, Pose>,
  active: ShotStack<Request>['shots'][number] | undefined,
): RigFrame<Pose, Blend & { from: Pose }> {
  const request = active?.request
  delete state.cut
  return {
    id: active?.id ?? '',
    destination: (previous) => adapter.destination(simulation, request, previous),
    blend(from, start) {
      const transition = state.back ?? request
      const defaults = adapter.blend(state.back ? undefined : request)
      const ticks = transition?.blendTicks ?? defaults.ticks
      if (!ticks) {
        state.cut = true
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
}
