/** How long a held direction waits before it repeats, so one press never moves twice by accident. */
export const repeatDelayMs = 800
/** How often a held direction repeats once the wait is over. */
export const repeatEveryMs = 50

/**
 * Hold to repeat on the screens, for keys and pads alike: the press itself moves at once (the caller does that), and
 * a direction still held after the wait repeats on a steady beat until it is let go. Time comes from the caller, so a
 * test can step it. A slow frame repeats once, never a burst: the beat starts again from that frame.
 */
export function createRepeater<Direction extends string>() {
  const held = new Map<Direction, { since: number; last: number }>()
  return {
    /** A direction went down now; one already held keeps its own time. */
    press(direction: Direction, now: number): void {
      if (!held.has(direction)) held.set(direction, { since: now, last: now })
    },
    release(direction: Direction): void {
      held.delete(direction)
    },
    releaseAll(): void {
      held.clear()
    },
    /** Every held direction waits the whole delay again from now: a new screen, or play, where nothing repeats. */
    restart(now: number): void {
      for (const time of held.values()) Object.assign(time, { since: now, last: now })
    },
    /** Whether any direction is held. */
    holding: (): boolean => held.size > 0,
    /** The held directions that repeat now. */
    due(now: number): Direction[] {
      const repeats: Direction[] = []
      for (const [direction, time] of held) {
        if (now - time.since < repeatDelayMs || now - time.last < repeatEveryMs) continue
        time.last = now
        repeats.push(direction)
      }
      return repeats
    },
  }
}
