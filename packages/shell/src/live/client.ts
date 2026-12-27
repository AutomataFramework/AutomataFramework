import { reportDevice } from './device/page.ts'
import type { Problem } from '@automataframework/core'
import { mount, unmount } from 'svelte'
import { type Change, contentEvent } from './event.ts'
import MistakeCard from './MistakeCard.svelte'

/** The game's port for a change (`window.__automata.changeContent`), there once the game has started. */
type Port = { changeContent?(id: string, text: string): 'ok' | Problem[] }
type Card = { show(problem: Problem): void; clear(path: string): void }

/** Hands a change to the game; a mistake shows the card, a good version of the file it names takes it away. */
export function heardChange(change: Change, port: Port, card: Card): void {
  const answer = port.changeContent?.(change.id, change.text)
  if (answer === undefined) return
  if (answer === 'ok') card.clear(change.path)
  else if (answer[0]) card.show(answer[0])
}

/** The card "A file has a mistake", over the game's box (marked by the shell); one at a time. */
function openCard(): Card {
  let shown: { problem: Problem; card: ReturnType<typeof mount> } | undefined
  const close = (): void => {
    if (shown) void unmount(shown.card)
    shown = undefined
  }
  return {
    show(problem) {
      // The watcher's second read can repeat the same diagnostic while the player is reading it.
      const previous = shown?.problem
      if (
        previous &&
        previous.file === problem.file &&
        previous.line === problem.line &&
        previous.message === problem.message &&
        previous.fix === problem.fix
      )
        return
      close()
      const box = document.querySelector<HTMLElement>('[data-automata="box"]') ?? document.body
      shown = { problem, card: mount(MistakeCard, { target: box, props: { problem, close } }) }
    },
    clear: (path) => (shown?.problem.file === path ? close() : undefined),
  }
}

/**
 * Listens for the dev server's changes (Observer) and hands each to the game: the page side of the live change.
 * @param hot - Hot module interface delivering content changes.
 */
export function startLive(hot: { on(event: string, listener: (change: Change) => void): void }): void {
  if (document.querySelector('meta[name="automata-dev"][content="preview"]'))
    reportDevice(hot as unknown as Parameters<typeof reportDevice>[0])
  const card = openCard()
  hot.on(contentEvent, (change) => heardChange(change, (window as { ['__automata']?: Port })['__automata'] ?? {}, card))
}
