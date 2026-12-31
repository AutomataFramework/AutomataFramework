import { clamp } from '../numbers/numbers.ts'
export { seededRandom } from '../numbers/random.ts'
/** The pitch spread an effect gets when the game names none: 5% higher or lower at most. */
export const pitchSpread = 0.05

/**
 * Which effects may play (Object Pool in its small form): at most `limit` at once, the one that started first giving up
 * its place; the same sound not again within `gap` seconds (the Event Queue chapter's cure for two asks in one frame);
 * each copy a little higher or lower. Music, background sound and loops never come here. No Web Audio and no clock:
 * the time is handed in, and so is the random (dependency injection).
 */
export function createVoices(options: { random: () => number; limit?: number; gap?: number }) {
  const limit = options.limit ?? 16
  const gap = options.gap ?? 0.1
  /** The voices playing, oldest first. */
  const playing: number[] = []
  const lastStart = new Map<string, number>()
  let next = 0

  const vary = (width: number) => (width === 0 ? 1 : 1 + (options.random() * 2 - 1) * width)

  return {
    /**
     * Asks to start an effect. Gives back its voice, its speed and the voices to stop to make room, or nothing when the
     * same sound started less than `gap` ago.
     */
    start(id: string, now: number, spread: number, gainSpread = 0) {
      const last = lastStart.get(id)
      if (last !== undefined && now - last < gap) return undefined
      lastStart.set(id, now)
      const evict = playing.length >= limit ? playing.splice(0, playing.length - limit + 1) : []
      const voice = next
      next += 1
      playing.push(voice)
      const rate = vary(clamp(spread, 0, 0.5))
      const gain = vary(clamp(gainSpread, 0, 1))
      return { voice, rate, gain, evict }
    },
    /** A voice has ended, or was stopped. */
    end(voice: number): void {
      const at = playing.indexOf(voice)
      if (at >= 0) playing.splice(at, 1)
    },
    count: (): number => playing.length,
  }
}
