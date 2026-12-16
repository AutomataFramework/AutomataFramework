import type { Clock } from '../../src/features/parts/clock.ts'

/** The one clock a test moves by hand, for pop-ups and timed screens: `run(ms)` fires each wait due, in order. */
export function handClock(): Clock & { run(ms: number): void } {
  let now = 0
  let waits: { at: number; fire: () => void }[] = []
  return {
    wait(ms, fire) {
      const one = { at: now + ms, fire }
      waits.push(one)
      return () => void (waits = waits.filter((other) => other !== one))
    },
    run(ms) {
      const end = now + ms
      for (const due of waits.filter((one) => one.at <= end).toSorted((a, b) => a.at - b.at)) {
        now = due.at
        waits = waits.filter((one) => one !== due)
        due.fire()
      }
      now = end
    },
  }
}
