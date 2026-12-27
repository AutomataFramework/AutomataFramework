import { clamp } from '../numbers/numbers.ts'
import { ticksPerSecond } from '../numbers/timers.ts'
/** What the loop needs from the browser. A test hands in its own. */
export type LoopEnv = { frame(callback: (time: number) => void): number; cancel(id: number): void }

const stepMs = 1000 / ticksPerSecond
// A frame that comes late (a hidden tab, a long pause) counts as at most this long, so nothing runs a burst of missed steps.
const longestFrameMs = 100
// Game speed is held between these: a hundredth, and ten times.
const slowestSpeed = 0.01
const fastestSpeed = 10

const browserEnv = (): LoopEnv => ({
  frame: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
})

/**
 * Calls `step` 60 times a second of game time and `draw` once a frame (Game Loop). `speed`, asked once a frame, is how
 * fast game time runs (1 is normal, held between 0.01 and 10): the frame's time counts that many times over, and the
 * step stays 1/60 s of game time, so a game does the very same at any speed. An error in either goes to `onError`
 * once and stops the loop. A paused clock holds its fraction. A waiting step did not run and is retried
 * next frame. A frozen step ran, but holds the newest picture until the next moving step.
 * @param run - Game callbacks to schedule.
 * @param env - Clock and frame scheduling environment.
 */
export function startLoop(
  run: {
    mode?(): 'playing' | 'paused' | 'waiting' | 'ended'
    step: (() => void) | (() => 'waiting' | 'frozen' | void)
    draw(tickProgress: number): void
    onError(error: unknown): void
    speed?(): number
  },
  env: LoopEnv = browserEnv(),
): { pause(): void; resume(): void } {
  let id: number | undefined
  let last: number | undefined
  let owed = 0
  let progress = 1
  let pinned = false
  const mode = () => run.mode?.() ?? 'playing'

  function advance(elapsed: number) {
    const speed = clamp(run.speed?.() ?? 1, slowestSpeed, fastestSpeed)
    let status = mode()
    if (status === 'paused') return
    if (status === 'playing' && owed < stepMs) owed += elapsed * speed
    // Fractional frame intervals can leave a full tick short by a rounding error.
    while (status === 'playing' && owed >= stepMs - 1e-9) {
      const result = run.step()
      if (result === 'waiting') {
        status = 'waiting'
        break
      }
      owed = Math.max(0, owed - stepMs)
      pinned = result === 'frozen'
      status = mode()
    }
    if (status === 'waiting') owed = stepMs
    else if (status === 'ended') owed = 0
    else if (status === 'paused') owed %= stepMs
    if (status === 'waiting' || status === 'ended') pinned = true
    progress = pinned ? 1 : owed / stepMs
  }

  const frame = (time: number): void => {
    id = undefined
    const elapsed = Math.min(longestFrameMs, last === undefined ? 0 : time - last)
    last = time
    try {
      advance(elapsed)
      run.draw(progress)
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
