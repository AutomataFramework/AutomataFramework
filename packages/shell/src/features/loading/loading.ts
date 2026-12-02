import { atom } from 'nanostores'

type Listed = { content?: { path?: unknown }[]; assets?: { path?: unknown }[] }

/**
 * How much of the game has arrived, from 0 to 1 (Observer: the loading screen reads `progress`). The total is known
 * once `automata.json` is read: the list itself, each content file and each asset. A file that fails still counts, so
 * the bar never sticks; the page says what went wrong instead.
 */
export function createLoading() {
  const progress = atom(0)
  const arrived = new Set<string>()
  let total = 0
  const count = (path: string): void => {
    arrived.add(path)
    if (total > 0) progress.set(Math.max(progress.get(), Math.min(1, arrived.size / total)))
  }
  return {
    progress,
    /** Wraps the reader of the game's files so each one is counted when it arrives. */
    track<T>(read: (path: string) => Promise<T>): (path: string) => Promise<T> {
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
    /** Everything is in. */
    finish: (): void => progress.set(1),
  }
}

export type Loading = ReturnType<typeof createLoading>
