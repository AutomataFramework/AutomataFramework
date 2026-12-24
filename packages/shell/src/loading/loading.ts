import { clamp } from '@automataframework/core'
import { atom } from 'nanostores'

type Listed = { content?: { path?: unknown }[]; assets?: { path?: unknown }[] }

/** One of the game's tips (`loadingTips` in its page file), by `random`: a tip is not the game, so not its seeded random. */
export const pickTip = (names: readonly string[] | undefined, random = Math.random): string | undefined =>
  names && names.length > 0 ? names[Math.floor(random() * names.length)] : undefined

/**
 * How much of the game has arrived, from 0 to 1 (Observer: the loading screen reads `progress`). The total is known
 * once `automata.json` is read: the list itself, each content file and each asset. A file that fails still counts, so
 * the bar never sticks; the page says what went wrong instead.
 */
export function createLoading(withStage = false) {
  const progress = atom(0)
  const arrived = new Set<string>()
  let total = 0
  // Reserve part of the bar before the first file arrives. Even a game with no assets still opens a stage.
  const files = withStage ? 0.9 : 1
  let warmed = 0
  const update = () => {
    if (total > 0) progress.set(clamp(files * (arrived.size / total) + (1 - files) * warmed, progress.get(), 1))
  }
  const count = (path: string): void => {
    arrived.add(path)
    update()
  }
  return {
    progress,
    art: atom<string | undefined>(),
    /** The tip in the player's words, set once the page file is read; empty for none. The screen never waits on it. */
    tip: atom(''),
    /** "Loading", in the device's language until the player's is known, then in theirs, as the tip is. */
    word: atom(''),
    /** The player's text size (`--ts`), once the settings are read: Bigger text grows the words and the tip. */
    look: atom(''),
    /** Wraps the reader of the game's files so each one is counted when it arrives. */
    track<Value>(read: (path: string) => Promise<Value>): (path: string) => Promise<Value> {
      return (path) =>
        read(path).then(
          (value) => {
            if (path === 'automata.json' && typeof value === 'string') {
              try {
                const listed = JSON.parse(value) as Listed
                total = 1 + (listed.content?.length ?? 0) + (listed.assets?.length ?? 0)
              } catch {
                // Not a list: the page will say so. The bar stays at the start.
              }
            }
            count(path)
            return value
          },
          (error: unknown) => {
            count(path)
            throw error
          },
        )
    },
    /** Counts a file read another way (pictures, sounds, fonts). */
    done: count,
    pipelineProgress(fraction: number) {
      warmed = fraction
      update()
    },
    /** Everything is in. */
    finish: (): void => progress.set(1),
  }
}
