// The safe box: the part of the game's box that a notch, a rounded corner or the home bar never covers. This is the
// one file of the shell that knows about a notch; every part that a player reads or presses sits in the safe box by
// its four variables, and the stage and the pop-ups read its place from the store.
import { type ReadableAtom, atom } from 'nanostores'

/** A place in the game box's pixels. */
export type SafeBox = { left: number; top: number; width: number; height: number }

type Side = 'top' | 'right' | 'bottom' | 'left'

/**
 * The four variables. On the page itself a side is the page's own word for it (`--automata-safe-top`, for a wrapped
 * app or a test), else the device's notch. A game in part of a page, or a side the top bar or the controls strip
 * meets, keeps no room: the page or the bar is what meets that edge.
 */
export function safeSides(where: { page: boolean; covered: { top: boolean; bottom: boolean } }) {
  const side = (name: Side): string =>
    !where.page || (name === 'top' && where.covered.top) || (name === 'bottom' && where.covered.bottom)
      ? '0px'
      : `var(--automata-safe-${name}, env(safe-area-inset-${name}, 0px))`
  return {
    '--safe-top': side('top'),
    '--safe-right': side('right'),
    '--safe-bottom': side('bottom'),
    '--safe-left': side('left'),
  }
}

/** The safe box in the game box's pixels, from the two boxes' places on the page; the whole box before layout. */
export function safeBoxOf(box: SafeBox, probe: SafeBox): SafeBox {
  if (probe.width === 0 || probe.height === 0) return { left: 0, top: 0, width: box.width, height: box.height }
  return { left: probe.left - box.left, top: probe.top - box.top, width: probe.width, height: probe.height }
}

/** The class of a part that fills the safe box (the HUD, the touch controls). */
export const safeClass = 'automata-safe'

/**
 * Sets the variables on `box` and keeps `safeBox` true as the box changes size, or the top bar or the strip comes or
 * goes. `page` is true when the game's box is the page itself.
 */
export function openSafeBox(box: HTMLElement, page: boolean): { safeBox: ReadableAtom<SafeBox> } {
  const probe = document.createElement('div')
  probe.className = safeClass
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText = `position:absolute;inset:var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left);pointer-events:none;visibility:hidden`
  box.prepend(probe)
  const safeBox = atom<SafeBox>(safeBoxOf(box.getBoundingClientRect(), probe.getBoundingClientRect()))
  const measure = (): void => {
    const covered = { top: parseFloat(box.style.top || '0') > 0, bottom: parseFloat(box.style.bottom || '0') > 0 }
    for (const [name, value] of Object.entries(safeSides({ page, covered }))) box.style.setProperty(name, value)
    const now = safeBoxOf(box.getBoundingClientRect(), probe.getBoundingClientRect())
    const was = safeBox.get()
    if (now.left !== was.left || now.top !== was.top || now.width !== was.width || now.height !== was.height)
      safeBox.set(now)
  }
  measure()
  new ResizeObserver(measure).observe(box)
  new ResizeObserver(measure).observe(probe)
  return { safeBox }
}
