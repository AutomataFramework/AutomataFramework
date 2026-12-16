import { type ReadableAtom, atom } from 'nanostores'

/** A button on a pop-up: its word and what it does. */
export type PopupAction = { label: string; does(): void }
/** A short message over the game. Its words are message names, so a language change shows at once. */
export type Popup = { id: number; word: string; inputs?: Record<string, unknown>; action?: PopupAction }
/** A question in a box the player must answer before going on. `safe` is the answer Escape or B gives. */
export type Dialog = {
  title: Words
  body?: Words
  buttons: { id: string; label: Words; main?: boolean }[]
  safe: string
  /** A count that goes down while it is asked, and the words read aloud once as it opens (never the count again). */
  count?: ReadableAtom<number | null>
  spoken?: Words
}
/** A message name, or words written out and written again as a language's words arrive ("Back to English"). */
export type Words = string | (() => string)
type Timer = { set(run: () => void, ms: number): unknown; clear(id: unknown): void }

const browserTimer: Timer = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
}
/** How long a pop-up with no button stays. */
const stays = 5000
/** More than this many at once and the oldest leaves. */
const most = 3

/**
 * The screen parts the shell and its screens share: pop-ups (Event Queue: anyone says, the page shows) and dialogs
 * (one at a time, the rest wait in line). Both are Nano Stores the Svelte parts draw.
 */
export function createParts(timer: Timer = browserTimer) {
  const popups = atom<Popup[]>([])
  const dialog = atom<Dialog | null>(null)
  const timers = new Map<number, unknown>()
  let held = false
  const leaveLater = (id: number): void =>
    void timers.set(
      id,
      timer.set(() => remove(id), stays),
    )
  const waiting: { dialog: Dialog; done(answer: string): void }[] = []
  let next = 1

  const remove = (id: number): void => {
    timer.clear(timers.get(id))
    timers.delete(id)
    popups.set(popups.get().filter((p) => p.id !== id))
  }
  const showNext = (): void => dialog.set(waiting[0]?.dialog ?? null)
  const answer = (id: string): void => {
    const first = waiting[0]
    if (!first || !first.dialog.buttons.some((b) => b.id === id)) return
    waiting.shift()
    showNext()
    first.done(id)
  }

  return {
    popups,
    dialog,
    /** Shows a pop-up. One with a button stays until it is pressed or closed; one without leaves after 5 seconds. */
    say(word: string, action?: PopupAction, inputs?: Record<string, unknown>): void {
      if (popups.get().some((p) => p.word === word)) return
      const id = next++
      const all = [...popups.get(), { id, word, ...(inputs ? { inputs } : {}), ...(action ? { action } : {}) }]
      for (const old of all.slice(0, Math.max(0, all.length - most))) remove(old.id)
      popups.set(all.slice(-most))
      if (!action) timers.set(id, held ? null : timer.set(() => remove(id), stays))
    },
    /**
     * Holds the pop-ups with no button while they wait to be seen (no room for them in play), and lets them go: each
     * then stays its whole 5 seconds from that moment.
     */
    hold(on: boolean): void {
      if (on === held) return
      held = on
      for (const id of timers.keys()) {
        timer.clear(timers.get(id))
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
    /** Asks a question in a dialog; the answer is the id of the button pressed. */
    ask(question: Dialog): Promise<string> {
      return new Promise((done) => {
        waiting.push({ dialog: question, done })
        if (waiting.length === 1) showNext()
      })
    },
    /** Answers the dialog showing now. An answer it does not have changes nothing. */
    answer,
    /** Escape or B: the dialog's safe answer. */
    escape(): void {
      const first = waiting[0]
      if (first) answer(first.dialog.safe)
    },
  }
}

export type Parts = ReturnType<typeof createParts>
