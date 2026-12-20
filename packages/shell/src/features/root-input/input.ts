import type { ReadableAtom as Readable } from 'nanostores'
import type { PadCommand } from '../remap/pad.ts'
import { createRepeater } from '../remap/repeat.ts'
import type { Host, View } from '../host/host.ts'
import { focusMoves, scrollList } from '../focus-moves/moves.ts'
import { keyCommand, padCommand } from '../replay/commands.ts'

export function createRootInput(host: Host, view: Readable<View>, root: () => HTMLElement | undefined) {
  const { turn, capturing, parts, sideways } = host
  const { open, talk } = host.game
  const gameKeys = (): boolean => view.get().kind === 'play' && !open.get() && talk.get() === null
  const modal = (): boolean => !!parts.dialog.get() || sideways.asking.get()
  const escapeModal = (): void => (parts.dialog.get() ? parts.escape() : sideways.playUpright())
  const { focusable, moveFocus, alongRow, moveInModal, slides } = focusMoves(root, (move) =>
    host.access.navigated(move),
  )
  function onSplash(): boolean {
    const current = view.get()
    return current.kind === 'screen' && current.screen.layout === 'splash'
  }

  /** Moves the focus for one arrow, in a dialog or along the screen; false when the arrow is not the shell's now. */
  function arrow(key: string): boolean {
    if (turn.asking.get()) return false
    if (modal()) {
      moveInModal(key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1)
      return true
    }
    // In play the arrows are the game's; while an action waits for its new key, the arrow is that key.
    if (gameKeys() || capturing.get() !== null || onSplash() || slides(document.activeElement, key)) return false
    if ((key === 'ArrowLeft' || key === 'ArrowRight') && alongRow(key === 'ArrowLeft' ? -1 : 1)) return true
    moveFocus(key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1, key === 'ArrowUp' || key === 'ArrowDown')
    return true
  }

  // A held arrow repeats on the shell's own beat, the same as a held d-pad (`createRepeater`), not the computer's.
  const heldArrows = createRepeater<string>()
  let beat = 0
  function arrowBeat(): void {
    beat = 0
    for (const key of heldArrows.due(performance.now())) if (!arrow(key)) heldArrows.release(key)
    if (heldArrows.holding()) beat = requestAnimationFrame(arrowBeat)
  }
  // An arrow pressed with Command, Control or Option never repeats: a Mac sends no key up for it while Command is down.
  function holdArrow({ key, metaKey, ctrlKey, altKey }: KeyboardEvent): void {
    if (metaKey || ctrlKey || altKey) return
    heldArrows.press(key, performance.now())
    if (beat === 0) beat = requestAnimationFrame(arrowBeat)
  }
  const letGo = (event: Event): void =>
    event instanceof KeyboardEvent && event.key !== 'Meta' ? heldArrows.release(event.key) : heldArrows.releaseAll()
  // An arrow held into a new screen waits the whole delay again there, the same as the pad.
  function onViewChange(): void {
    heldArrows.restart(performance.now())
    requestAnimationFrame(noteFocus)
  }

  /** What has the focus, for the strip's hint: a drop-down's heading (`data-fold`), a slider, or anything else. */
  function noteFocus(): void {
    const part = document.activeElement
    const fold = part?.getAttribute('data-fold')
    const kind = fold === 'open' || fold === 'closed' ? fold : slides(part, 'ArrowLeft') ? 'slider' : 'other'
    if (host.focusKind.get() !== kind) host.focusKind.set(kind)
  }

  /** In a replay the keys and the pad call the replay's commands; Tab and Enter still reach the bar's buttons. While a
   * video is made, Escape and B only stop it. */
  function replayCommand(command: ReturnType<typeof padCommand>, event?: Event): void {
    if (!command) return
    event?.preventDefault()
    if (host.film.saving.get()) return void (command === 'close' && host.film.stop())
    if (command === 'save-video' || command === 'save-picture')
      return void host.film[command === 'save-video' ? 'saveVideo' : 'savePicture']()
    host.replay.command(command)
  }

  function keydown(event: KeyboardEvent): void {
    host.noteKeyboard()
    requestAnimationFrame(noteFocus)
    if (view.get().kind === 'replay' && !modal()) return replayCommand(keyCommand(event.key), event)
    // The computer's own repeat still steps a slider's value; everywhere else the shell's beat repeats the arrow.
    if (event.repeat && event.key.startsWith('Arrow') && !gameKeys())
      return void (slides(event.target as Element, event.key) || event.preventDefault())
    if (modal()) {
      if (event.key === 'Escape') escapeModal()
      else if (event.key === 'Tab') {
        event.preventDefault()
        moveInModal(event.shiftKey ? -1 : 1)
      } else if (event.key.startsWith('Arrow')) {
        event.preventDefault()
        arrow(event.key)
        holdArrow(event)
      }
      return
    }
    // While an action waits for its new key, the next key is its key; Escape leaves it as it was.
    if (capturing.get() !== null && !gameKeys()) return
    host.settleFocus()
    // On the splash any key skips it, wherever the focus is.
    if (onSplash()) {
      if (event.key !== 'Tab') host.send('skip')
      return
    }
    if (event.key === 'Escape') return goBack()
    // Tab moves the focus itself, after this: the part it lands on ticks.
    if (event.key === 'Tab' && !gameKeys()) host.access.navigated()
    if (gameKeys() || !event.key.startsWith('Arrow')) return
    if (!arrow(event.key)) return
    event.preventDefault()
    holdArrow(event)
  }

  /** A pad press on a screen: the d-pad moves the focus, A presses, B goes back, Start pauses or goes on. */
  function padPress(command: PadCommand): void {
    if (turn.asking.get()) return void (command === 'press' && turn.dismiss())
    host.noteKeyboard()
    requestAnimationFrame(noteFocus)
    if (view.get().kind === 'replay' && !modal()) {
      if (command === 'start' && !host.film.saving.get()) {
        const choice = root()?.querySelector<HTMLButtonElement>('.save-choice [aria-pressed=false]')
        choice?.focus()
        choice?.click()
        return
      }
      return replayCommand(padCommand(command))
    }
    if (!modal() && (command === 'slower' || command === 'faster')) return host.game.tab(command === 'slower' ? -1 : 1)
    if (['slower', 'faster', 'video', 'picture'].includes(command)) return
    if (modal()) {
      if (command === 'back') return escapeModal()
      if (command === 'press') {
        const active = document.activeElement as HTMLElement | null
        if (active?.closest('.modal')) active.click()
        else moveInModal(1)
        return
      }
      if (command !== 'start') moveInModal(command === 'up' || command === 'left' ? -1 : 1)
      return
    }
    host.settleFocus()
    if (gameKeys() || ((open.get() || talk.get()) && command === 'start'))
      return void (command === 'start' && host.send('pause'))
    if (onSplash()) return host.send('skip')
    if (command === 'back') return goBack()
    if (command === 'start') return host.send('resume')
    const active = document.activeElement
    const range = active instanceof HTMLInputElement && active.type === 'range' ? active : undefined
    if (range && (command === 'left' || command === 'right')) {
      if (command === 'left') range.stepDown()
      else range.stepUp()
      range.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    if (command === 'press') {
      if (root()?.querySelector('.credits-roll')) return
      if (focusable().includes(active as HTMLElement)) (active as HTMLElement).click()
      else moveFocus(1)
      return
    }
    if ((command === 'left' || command === 'right') && alongRow(command === 'left' ? -1 : 1)) return
    moveFocus(command === 'up' || command === 'left' ? -1 : 1, command === 'up' || command === 'down')
  }
  /** One step back, as Escape takes it: a dialog closed, a waiting action left as it was, play paused, a screen back. */
  function goBack(): void {
    if (turn.asking.get()) return
    if (modal()) return escapeModal()
    if (capturing.get() !== null) {
      host.capture(null)
      return host.reportControls({ word: 'leftAsItWas' })
    }
    if (view.get().kind === 'replay') return replayCommand('close')
    if (open.get()) return host.game.back()
    host.send(view.get().kind === 'play' ? 'pause' : 'back')
  }
  let pendingScroll = 0
  /** The right stick on a screen: scrolls its list of parts, if the list is longer than its card. */
  function padScroll(pixels: number): void {
    if (turn.asking.get() || modal() || (view.get().kind !== 'screen' && !open.get() && !talk.get())) return
    const list = scrollList(root())
    if (open.get()) {
      pendingScroll += pixels
      pixels = Math.trunc(pendingScroll / 54) * 54
      pendingScroll -= pixels
    }
    if (pixels) list?.scrollBy({ top: pixels, behavior: 'instant' })
  }

  return { keydown, letGo, noteFocus, padPress, goBack, padScroll, onViewChange }
}
