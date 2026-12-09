type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>

/**
 * The browser's Back as a step back (Chain of Responsibility: `back` hands it to whatever is on top, as Escape does).
 * After the player's first press, the page's history holds one entry for each step Back would undo (`depth`): a screen
 * opened, a question or dialog, an action waiting for its key. Back takes one step; the shell's own ways back take
 * their entries away (one `go`, whose own popstate is skipped). Before the first press nothing is pushed, as a browser
 * would skip entries made without one; off, it leaves the history alone. After a reload the page starts over on its
 * first screen, so the entries left from before are gone back over at once. One `go` at a time: in WebKit a push or a `go`
 * made before the last `go` lands drops it, its popstate never comes, and the next Back would be skipped in its place.
 */
export function followBack(options: {
  on: boolean
  history: { readonly state: unknown; pushState(state: unknown, unused: string): void; go(by: number): void }
  events: Events
  depth(): number
  back(): void
}): { sync(): void; stop(): void } {
  let armed = false
  let pushed = 0
  let skip = 0
  function sync(): void {
    if (!options.on || !armed || skip > 0) return
    const want = options.depth()
    while (pushed < want) options.history.pushState({ automataStep: (pushed += 1) }, '')
    if (want >= pushed) return
    skip += 1
    const by = want - pushed
    pushed = want
    options.history.go(by)
  }
  const gesture = (): void => {
    if (armed) return
    armed = true
    sync()
  }
  const popped = (event: Event): void => {
    if (skip > 0) {
      skip -= 1
      return sync()
    }
    const step = (event as PopStateEvent).state as { automataStep?: number } | null
    pushed = step?.automataStep ?? 0
    options.back()
    sync()
  }
  const kinds = ['keydown', 'pointerdown'] as const
  for (const kind of kinds) options.events.addEventListener(kind, gesture, { capture: true })
  options.events.addEventListener('popstate', popped)
  const left = (options.history.state as { automataStep?: number } | null)?.automataStep ?? 0
  if (options.on && left > 0) {
    skip += 1
    options.history.go(-left)
  }
  return {
    sync,
    stop(): void {
      for (const kind of kinds) options.events.removeEventListener(kind, gesture, { capture: true })
      options.events.removeEventListener('popstate', popped)
    },
  }
}
