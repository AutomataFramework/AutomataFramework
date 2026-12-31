import { type ReadableAtom, atom } from 'nanostores'

/** A place in the game box's pixels. */
export type SafeBox = { left: number; top: number; width: number; height: number }

/** The top bar starts below the notch. Only the part of the bottom inset above the strip reaches the game. */
export function safeSides(page: boolean, topBar: boolean, stripHeight: number) {
  const side = (name: string) => (page ? `var(--automata-safe-${name}, 0px)` : '0px')
  return {
    '--safe-top': topBar ? '0px' : side('top'),
    '--safe-right': side('right'),
    '--safe-bottom': page && stripHeight ? `max(0px, ${side('bottom')} - ${stripHeight}px)` : side('bottom'),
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
    const topBar = Boolean(box.style.top) && box.style.top !== '0px'
    const sides = safeSides(page, topBar, parseFloat(box.style.bottom))
    for (const [name, value] of Object.entries(sides)) box.style.setProperty(name, value)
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
