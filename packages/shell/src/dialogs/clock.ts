/** Something to wait on: the page's own timers, or a test's clock. `wait` gives back a way to call the wait off. */
export type Clock = { now?(): number; wait(ms: number, fire: () => void): () => void }

/** The page's own timers: the one clock pop-ups and timed screens wait on. */
export const pageClock: Clock = {
  now: () => performance.now(),
  wait(ms, fire) {
    const timer = setTimeout(fire, ms)
    return () => clearTimeout(timer)
  },
}
