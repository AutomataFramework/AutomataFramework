/** How long "Keep it?" waits before the language goes back by itself. */
export const keepSeconds = 10

/**
 * "Keep this language?" as a small State machine (nothing asked, asking, then kept or gone back), on an injected clock:
 * the count is the clock's, not the frames', so a hidden page still goes back on time. No timers, no page.
 */
export function keepLanguage(now: () => number) {
  let asked: { before: string; at: number } | null = null
  const passed = (): number => (asked ? now() - asked.at : 0)
  return {
    asking: (): boolean => asked !== null,
    /** Starts asking, remembering the language from before; false while a question is already asked. */
    start(before: string): boolean {
      if (asked) return false
      asked = { before, at: now() }
      return true
    },
    secondsLeft: (): number => Math.max(0, keepSeconds - Math.floor(passed() / 1000)),
    /** The count has run out: the language goes back. */
    due: (): boolean => asked !== null && passed() >= keepSeconds * 1000,
    /** The answer: the language to go back to, or null when it is kept (or nothing was asked). */
    end(answer: 'keep' | 'back'): string | null {
      const before = answer === 'back' ? (asked?.before ?? null) : null
      asked = null
      return before
    },
  }
}

/** What is read aloud as the question opens, once: its title, how long is left, and its line. The count is not said again. */
export const spokenQuestion = (words: { title: string; seconds: string; body: string }): string =>
  `${words.title} ${words.seconds}. ${words.body}`
