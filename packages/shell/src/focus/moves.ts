import { gridMove } from '../lobby/grid.ts'

/** A slider keeps left and right for its value; every other arrow moves focus along the list. */
const slides = (part: Element | null, key: string): boolean =>
  part instanceof HTMLInputElement && part.type === 'range' && (key === 'ArrowLeft' || key === 'ArrowRight')

const available = (part: HTMLElement) => !part.closest('[inert],[hidden]') && part.getClientRects().length > 0

export function focusMoves(root: () => HTMLElement | undefined, navigated: (move: () => void) => void) {
  /** Moves the focus along a dialog's buttons, round from the end to the start; it never leaves the dialog. */
  function moveInModal(step: 1 | -1): void {
    const all = [...(root()?.querySelectorAll<HTMLElement>('.modal button') ?? [])]
    if (all.length === 0) return
    const now = all.indexOf(document.activeElement as HTMLElement)
    focus(all[now < 0 ? 0 : (now + step + all.length) % all.length])
  }
  // A pop-up's buttons come last, so the d-pad and the arrows reach "Get it now" and its close button too.
  const focusable = (): HTMLElement[] => {
    const dialog = root()?.querySelector('.game-screen [role=dialog]')
    const controls = [
      ...(root()?.querySelectorAll<HTMLElement>(
        '.view button:not([disabled]), .view input, .view .attribution[tabindex], .view [role=button][tabindex], .touch.editing button, .popups button',
      ) ?? []),
    ].filter(available)
    // A read-only Journal detail uses Back and Close outside the card.
    const actions = dialog && controls.filter((node) => dialog.contains(node))
    return actions?.length ? actions : controls
  }
  /** Moves the focus for the player, so the part it lands on ticks. */
  function focus(part: HTMLElement | undefined): void {
    if (!part) return
    navigated(() => part.focus({ preventScroll: false, focusVisible: true } as FocusOptions))
  }

  /** Moves the focus one part along the screen, round from the end to the start. */
  function moveFocus(step: 1 | -1, vertical = false): void {
    const active = document.activeElement
    const journal = active?.closest('.journal')
    if (vertical && journal && !active?.closest('.journal [role=dialog]')) {
      const lines = journal.querySelector<HTMLElement>('.lines')
      const first = lines && [...lines.querySelectorAll<HTMLButtonElement>('button:not([disabled])')].find(available)
      if (lines && !first && lines.scrollHeight > lines.clientHeight) {
        const before = lines.scrollTop
        lines.scrollBy({ top: step * Math.min(54, lines.clientHeight), behavior: 'instant' })
        if (lines.scrollTop !== before) return
      }
      if (step === 1 && active?.closest('.inner') && first) return focus(first)
    }
    const all = focusable()
    if (all.length === 0) return
    const now = all.indexOf(document.activeElement as HTMLElement)
    focus(gridMove(all, now, step, vertical))
  }
  /** In a menu of two buttons to a row, Left and Right move only to the button beside, on the same row. */
  function alongRow(step: 1 | -1): boolean {
    const now = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const strip = now?.closest('.tabs.inner')
    if (now && strip) {
      const tabs = [...strip.querySelectorAll<HTMLElement>('button')]
      focus(tabs[(tabs.indexOf(now) + step + tabs.length) % tabs.length])
      return true
    }
    const list = now?.closest('.items.pairs')
    if (!now || !list) return false
    const top = now.getBoundingClientRect().top
    const beside = [...list.querySelectorAll<HTMLElement>(':scope > button')].filter(
      (one) => Math.abs(one.getBoundingClientRect().top - top) < 2,
    )
    focus(beside[beside.indexOf(now) + step])
    return true
  }
  return { focusable, moveFocus, alongRow, moveInModal, slides }
}

export function scrollList(root?: HTMLElement) {
  const rows = '[data-pack] section > div'
  const find = (selector: string) => root?.querySelector<HTMLElement>(selector)
  return find(rows + ':focus-within') ?? find(rows) ?? find('.journal .lines, .view .items:not(.journal-body)')
}
