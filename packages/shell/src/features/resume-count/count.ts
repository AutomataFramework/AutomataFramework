import { atom } from 'nanostores'

/** Wall time belongs to the shell. No input or simulation step enters the recording during the count. */
export function resumeCount(now: () => number) {
  const current = atom<{ number: number; progress: number } | null>(null)
  let start = 0
  let duration = 0
  const stop = () => current.set(null)
  const elapsed = () => Math.max(0, (now() - start) / duration)
  return {
    current,
    stop,
    start(motion: number) {
      if (motion === 2) return stop()
      duration = motion === 1 ? 400 : 1000
      start = now()
      current.set({ number: 3, progress: 0 })
    },
    holds: () => current.get() !== null && elapsed() < 3,
    draw() {
      if (!current.get()) return
      const seconds = elapsed()
      if (seconds >= 3) return stop()
      current.set({ number: 3 - Math.floor(seconds), progress: seconds % 1 })
    },
  }
}
