export type HandBack = { readonly release: true; readonly blendTicks?: number; readonly ease?: 'smooth' | 'straight' }

type Transition = Omit<HandBack, 'release'>
export type ShotStack<Request> = {
  next: number
  shots: { id: string; request: Request }[]
  back?: Transition
}

/** Both rigs save the stack as data. A newer request wins a tie, even after a load. */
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
