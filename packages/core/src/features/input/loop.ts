/** What the loop needs from the browser. A test hands in its own. */
export type LoopEnv = { frame(callback: (time: number) => void): number; cancel(id: number): void }

const stepMs = 1000 / 60
// A frame that comes late (a hidden tab, a long pause) counts as at most this long, so nothing runs a burst of missed steps.
const longestFrameMs = 100
// Game speed is held between these: a hundredth, and ten times.
const slowestSpeed = 0.01
const fastestSpeed = 10
// Frame times add up with rounding; this much short of a whole step still counts as one, so 1/120 s twice is a step.
const roundingMs = 1e-6

const browserEnv = (): LoopEnv => ({
  frame: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
})

/**
 * Calls `step` 60 times a second of game time and `draw` once a frame (Game Loop). `speed`, asked once a frame, is how
 * fast game time runs (1 is normal, held between 0.01 and 10): the frame's time counts that many times over, and the
 * step stays 1/60 s of game time, so a game does the very same at any speed. `draw` is handed the share of the next
 * step already owed, from 0 up to but not 1, for drawing between ticks. An error in either goes to `onError` once and
 * stops the loop.
 */
export function startLoop(
  run: { step(): void; draw(share: number): void; onError(error: unknown): void; speed?(): number },
  env: LoopEnv = browserEnv(),
): { pause(): void; resume(): void } {
  let id: number | undefined
  let last: number | undefined
  let owed = 0

  const frame = (time: number): void => {
    id = undefined
    const speed = Math.min(fastestSpeed, Math.max(slowestSpeed, run.speed?.() ?? 1))
    owed += Math.min(longestFrameMs, last === undefined ? 0 : time - last) * speed
    last = time
    try {
      while (owed >= stepMs - roundingMs) {
        run.step()
        owed = Math.max(0, owed - stepMs)
      }
      run.draw(owed / stepMs)
    } catch (error) {
      owed = 0
      run.onError(error)
      return
    }
    id = env.frame(frame)
  }

  const resume = (): void => {
    if (id !== undefined) return
    last = undefined
    id = env.frame(frame)
  }
  resume()
  return {
    pause(): void {
      if (id !== undefined) env.cancel(id)
      id = undefined
    },
    resume,
  }
}
