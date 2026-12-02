import { atom } from 'nanostores'

/** How often the page asks whether a new version is there: 10 minutes. */
const tenMinutes = 10 * 60 * 1000

/**
 * Notices a new version of the game on the server (Observer): `automata.json` read again, with no cache, differs from
 * the one the page started with. It checks when `check` is called (the page coming back into view) and on `every`'s
 * clock. A check that fails (offline) says nothing.
 */
export function watchVersion(options: { first: string; read(): Promise<string>; every?(run: () => void): void }) {
  const ready = atom(false)
  const check = async (): Promise<void> => {
    if (ready.get()) return
    try {
      if ((await options.read()) !== options.first) ready.set(true)
    } catch {
      // Offline or the server is busy: ask again later.
    }
  }
  const every = options.every ?? ((run) => void setInterval(run, tenMinutes))
  every(() => void check())
  return { ready, check }
}
