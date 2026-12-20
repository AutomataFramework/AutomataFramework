import type { Clock } from '../../src/features/notices/clock.ts'

/**
 * The one clock a test moves by hand, for pop-ups, timed screens and the saving sign: `run(ms)` moves it on by `ms`
 * and `to(at)` moves it to `at`, each firing every wait that falls due, in order.
 */
export function handClock(): Clock & { run(ms: number): void; to(at: number): void } {
  let now = 0
  let waits: { at: number; fire: () => void }[] = []
  const to = (end: number): void => {
    for (const due of waits.filter((one) => one.at <= end).toSorted((a, b) => a.at - b.at)) {
      if (!waits.includes(due)) continue
      now = due.at
      waits = waits.filter((one) => one !== due)
      due.fire()
    }
    now = end
  }
  return {
    now: () => now,
    wait(ms, fire) {
      const one = { at: now + ms, fire }
      waits.push(one)
      return () => void (waits = waits.filter((other) => other !== one))
    },
    run: (ms) => to(now + ms),
    to,
  }
}
