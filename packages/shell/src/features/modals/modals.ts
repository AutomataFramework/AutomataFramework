import { stateMachine } from '@automataframework/core'
import { type ReadableAtom, atom } from 'nanostores'

/** A question in a box the player must answer before going on. `safe` is the answer Escape or B gives. */
export type Dialog = {
  title: Words
  body?: Words
  detail?: Words
  stack?: boolean
  buttons: { id: string; label: Words; main?: boolean }[]
  safe: string
  /** A count that goes down while it is asked, and the words read aloud once as it opens (never the count again). */
  count?: ReadableAtom<number | null>
  spoken?: Words
  /** Drawn as a page that fills the game's box, in the splash screens' look, instead of a card over the game. */
  full?: boolean
}
/** A message name, or words written out and written again as a language's words arrive ("Back to English"). */
export type Words = string | (() => string)

/** The priority levels, lowest first. Only levels with a user exist; a higher one is one more name, after `question`. */
const order = ['none', 'notice', 'question'] as const
/** How much a modal matters: a `question` goes on top of a `notice`, never the other way round. */
export type ModalLevel = Exclude<(typeof order)[number], 'none'>
type Waiting = { dialog: Dialog; done(answer: string): void }

/**
 * Modals by priority (State, with Pushdown Automata): the open levels are a stack on core's `stateMachine`, and each
 * level keeps its own line, first come first shown. The modal shown is the first in the top level's line; a modal
 * under a higher one is paused, still there, and shows again when the one on top is closed.
 */
export function createModals() {
  const machine = stateMachine<undefined>(Object.fromEntries(order.map((level) => [level, {}])))
  const stack: string[] = ['none']
  const lines = new Map<string, Waiting[]>(order.map((level) => [level, []]))
  const dialog = atom<Dialog | null>(null)
  const rank = (level: string): number => order.indexOf(level as (typeof order)[number])
  const lineOf = (level: string): Waiting[] => lines.get(level) ?? []
  const shown = (): Waiting | undefined => lineOf(machine.top(stack) ?? 'none')[0]
  // Every level waiting above the top goes on, lowest first, so the highest ends on top.
  const openWaiting = (): void => {
    for (const level of order) {
      if (rank(level) > rank(machine.top(stack) ?? 'none') && lineOf(level).length > 0)
        machine.push(stack, level, undefined)
    }
    dialog.set(shown()?.dialog ?? null)
  }
  const answer = (id: string): void => {
    const first = shown()
    if (!first || !first.dialog.buttons.some((button) => button.id === id)) return
    const line = lineOf(machine.top(stack) ?? 'none')
    line.shift()
    if (line.length === 0) machine.pop(stack, undefined)
    openWaiting()
    first.done(id)
  }

  return {
    dialog,
    /** The open levels, bottom first: `none` and then each level with a modal on the stack. */
    levels: (): string[] => [...stack],
    /** Asks a question at a level (a `question` unless said); the answer is the id of the button pressed. */
    ask(question: Dialog, level: ModalLevel = 'question'): Promise<string> {
      return new Promise((done) => {
        lineOf(level).push({ dialog: question, done })
        openWaiting()
      })
    },
    /** Answers the modal showing now. An answer it does not have changes nothing. */
    answer,
    /** Escape or B: the shown modal's safe answer. */
    escape(): void {
      const first = shown()
      if (first) answer(first.dialog.safe)
    },
  }
}
