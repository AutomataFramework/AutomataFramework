import { atom } from 'nanostores'
import { createModals } from '../modals/modals.ts'
import { type Clock, pageClock } from './clock.ts'

export type { Dialog, Words } from '../modals/modals.ts'

/** A button on a pop-up: its word and what it does. */
export type PopupAction = { label: string; does(): void }
/** A short message over the game. Its words are message names, so a language change shows at once. */
export type Popup = {
  busy?: boolean
  player?: number
  id: number
  word: string
  inputs?: Record<string, unknown>
  action?: PopupAction
}
/** How long a pop-up with no button stays. */
const stays = 5000
/** More than this many at once and the oldest leaves. */
const most = 3

/**
 * The screen parts the shell and its screens share: pop-ups (Event Queue: anyone says, the page shows) and dialogs
 * (one at a time, by priority: `modals.ts`). Both are Nano Stores the Svelte parts draw.
 */
export function createParts(clock: Clock = pageClock) {
  const popups = atom<Popup[]>([])
  // Each pop-up with no button: the way to call off its leaving, or null while held.
  const timers = new Map<number, (() => void) | null>()
  let held = false
  const leaveLater = (id: number): void =>
    void timers.set(
      id,
      clock.wait(stays, () => remove(id)),
    )
  let next = 1

  const remove = (id: number): void => {
    timers.get(id)?.()
    timers.delete(id)
    popups.set(popups.get().filter((p) => p.id !== id))
  }

  return {
    popups,
    network: atom<Popup | undefined>(),
    ...createModals(),
    /** Shows a pop-up. One with a button stays until it is pressed or closed; one without leaves after 5 seconds. */
    say(word: string, action?: PopupAction, inputs?: Record<string, unknown>, player?: number): void {
      if (popups.get().some((p) => p.word === word && p.player === player)) return
      const id = next++
      const all = [
        ...popups.get(),
        {
          id,
          word,
          ...(player === undefined ? {} : { player }),
          ...(inputs ? { inputs } : {}),
          ...(action ? { action } : {}),
        },
      ]
      for (const old of all.slice(0, Math.max(0, all.length - most))) remove(old.id)
      popups.set(all.slice(-most))
      if (!action) timers.set(id, held ? null : clock.wait(stays, () => remove(id)))
    },
    /**
     * Holds the pop-ups with no button while they wait to be seen (no room for them in play), and lets them go: each
     * then stays its whole 5 seconds from that moment.
     */
    hold(on: boolean): void {
      if (on === held) return
      held = on
      for (const id of timers.keys()) {
        timers.get(id)?.()
        if (on) timers.set(id, null)
        else leaveLater(id)
      }
    },
    /** Presses a pop-up's button: it does its job once and the pop-up goes. */
    press(id: number): void {
      const found = popups.get().find((p) => p.id === id)
      if (!found) return
      remove(id)
      found.action?.does()
    },
    close: remove,
  }
}

export type Parts = ReturnType<typeof createParts>
