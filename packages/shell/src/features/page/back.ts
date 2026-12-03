type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>

/**
 * The browser's Back as a step back (Chain of Responsibility: `back` hands it to whatever is on top, as Escape does).
 * After the player's first press, the page's history holds one entry for each step Back would undo (`depth`): a screen
 * opened, a question or dialog, an action waiting for its key. Back takes one step; the shell's own ways back take
 * their entries away (one `go`, whose own popstate is skipped). Before the first press nothing is pushed, as a browser
 * would skip entries made without one; off, it leaves the history alone.
 */
export function followBack(options: {
  on: boolean
  history: { pushState(state: unknown, unused: string): void; go(by: number): void }
  events: Events
  depth(): number
  back(): void
}): { sync(): void; stop(): void } {
  let armed = false
  let pushed = 0
  let skip = 0
  function sync(): void {
    if (!options.on || !armed) return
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
    if (skip > 0) return void (skip -= 1)
    const step = (event as PopStateEvent).state as { automataStep?: number } | null
    pushed = step?.automataStep ?? 0
    options.back()
    sync()
  }
  const kinds = ['keydown', 'pointerdown'] as const
  for (const kind of kinds) options.events.addEventListener(kind, gesture, { capture: true })
  options.events.addEventListener('popstate', popped)
  return {
    sync,
    stop(): void {
      for (const kind of kinds) options.events.removeEventListener(kind, gesture, { capture: true })
      options.events.removeEventListener('popstate', popped)
    },
  }
}
