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
