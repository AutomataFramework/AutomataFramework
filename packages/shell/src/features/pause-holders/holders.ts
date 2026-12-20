import { atom, type ReadableAtom } from 'nanostores'

export const pauseHolderNames = ['menu', 'select', 'screen', 'wheel', 'debug', 'turn'] as const
export type PauseHolder = (typeof pauseHolderNames)[number]
export type PauseHolders = {
  held: ReadableAtom<readonly PauseHolder[]>
  set(name: PauseHolder, on: boolean): void
  free(but?: PauseHolder): boolean
}
export function createPauseHolders(): PauseHolders {
  const held = atom<readonly PauseHolder[]>([])
  return {
    held,
    set(name, on) {
      const previous = held.get()
      if (previous.includes(name) === on) return
      held.set(pauseHolderNames.filter((one) => (one === name ? on : previous.includes(one))))
    },
    free: (but) => held.get().every((name) => name === but),
  }
}

/** A game screen may close while the debugger still holds play. Count down only after both release. */
export function onGameResume(holders: PauseHolders, resume: () => void) {
  let waiting = false
  holders.held.listen((held) => {
    if (held.includes('menu')) waiting = false
    else if (held.some((name) => name !== 'debug')) waiting = true
    else if (waiting && !held.length) {
      waiting = false
      resume()
    }
  })
}

export function followSound(
  view: ReadableAtom<{ kind: string }>,
  holders: PauseHolders,
  sound: { playing(on: boolean): void },
) {
  const update = () => sound.playing(view.get().kind === 'play' && holders.free())
  view.subscribe(update)
  holders.held.listen(update)
}
