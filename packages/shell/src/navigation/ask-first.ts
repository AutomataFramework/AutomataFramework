import { flushSync } from 'svelte'
import type { Dialog, Words } from '../parts/parts.ts'
import { savedWhen } from '../saves/saves-screen/saves-screen.ts'

/** The buttons on the screen showing now, in order: what the focus goes back to after a question. */
export const viewButtons = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('.view button')]

/** One question the shell asks before it acts: its words, and which answer is the main button ("keep" by default). */
export type Question = {
  title: Words
  body: Words
  detail?: Words
  stack?: boolean
  keep: Words
  yes: Words
  main?: 'keep' | 'yes'
}

/**
 * The shell's own questions, asked in its dialog before a load, a save over, a delete, a leave or putting an earlier
 * save back. Only one is open at a time; `go` runs only on the answer that goes on, and Back or Escape is "keep".
 */
export function createAskFirst(options: {
  root: HTMLElement
  /** Asks a question in the shell's own dialog; the answer is the id of the button pressed. */
  ask(dialog: Dialog): Promise<string>
  /** Answers the dialog showing now, as its button would. */
  answer(id: string): void
}) {
  // The shell's own question showing now, if any: `ask-yes` and `ask-no` answer it at once, as they answer a flow's.
  let asked: (() => void) | undefined

  /** Asks first; `go` runs only on "yes". The main button is the safe "keep" one unless the question says otherwise. */
  function askFirst({ keep: keepLabel, yes: yesLabel, main, ...question }: Question, go: () => void): void {
    const keep = { id: 'keep', label: keepLabel }
    const yes = { id: 'yes', label: yesLabel }
    const buttons = main === 'yes' ? [{ ...yes, main: true }, keep] : [{ ...keep, main: true }, yes]
    const at = viewButtons(options.root).indexOf(document.activeElement as HTMLElement)
    asked = go
    void options.ask({ ...question, buttons, safe: 'keep' }).then((answer) => {
      // A "no" gives the focus back to the part that asked, once its screen is drawn again under no dialog.
      if (answer !== 'yes') requestAnimationFrame(() => (flushSync(), viewButtons(options.root)[at]?.focus()))
      if (asked !== go) return
      asked = undefined
      if (answer === 'yes') go()
    })
  }

  /** Answers the shell's own question from an event; false when none is showing. */
  function answerAsked(event: string): boolean {
    const go = asked
    if (!go || (event !== 'ask-yes' && event !== 'ask-no')) return false
    asked = undefined
    options.answer(event === 'ask-yes' ? 'yes' : 'keep')
    if (event === 'ask-yes') go()
    return true
  }

  return { askFirst, answerAsked }
}

/**
 * The question a damaged save asks when the save before it is kept (step 10): "Load the earlier save" is the main
 * answer, since the damaged one cannot be played either way; "Not now" changes nothing. Its words follow the language.
 */
export function earlierQuestion(
  word: (name: string, inputs?: Record<string, unknown>) => string,
  save: () => string,
  savedAt: number,
): Question {
  const when = (): string => savedWhen(savedAt, Date.now(), document.documentElement.lang || 'en', word('today'))
  return {
    title: () => word('askEarlier', { save: save() }),
    body: 'askEarlierBody',
    detail: () => word('askEarlierWhen', { when: when() }),
    stack: true,
    keep: 'notNow',
    yes: 'loadEarlier',
    main: 'yes',
  }
}
