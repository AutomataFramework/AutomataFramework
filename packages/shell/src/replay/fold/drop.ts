import { fadeTo } from '../../theme/moves.ts'

/** A list's parts and the focus in it, taken just before a press on one of its headings is drawn. */
export type Before = { parts: Set<Element>; focus: Element | null }
export const before = (list: HTMLElement): Before => ({
  parts: new Set(list.children),
  focus: list.contains(document.activeElement) ? document.activeElement : null,
})

/**
 * Once a press on `heading` is drawn: the rows that came in fade in (at once with Less motion); where the list scrolls,
 * the heading becomes its first whole row; and a focus left on a row that went goes to the
 * heading of the drop-down that closed (`closed`), else to the one pressed.
 */
export function settle(list: HTMLElement, was: Before, heading: HTMLElement, closed: HTMLElement | null): void {
  const came = [...list.children].filter((part) => !was.parts.has(part)) as HTMLElement[]
  for (const part of came) {
    part.style.opacity = '0'
    fadeTo(part, 1)
  }
  if (was.focus && !was.focus.isConnected) (closed ?? heading).focus({ preventScroll: true })
  // As far as the list can go: a list that holds its rows whole does not move.
  list.scrollTop += from(list, heading, 'top') - Number.parseFloat(getComputedStyle(list).paddingTop)
}

/** How far an edge of `part` is from the same edge of `list`, in the list's own pixels: a card still growing in is
 * drawn smaller than it is laid out, so the browser's own scroll into view falls short while it grows. */
const from = (list: HTMLElement, part: Element, edge: 'top' | 'bottom'): number => {
  const box = list.getBoundingClientRect()
  return (part.getBoundingClientRect()[edge] - box[edge]) / (box.height / list.offsetHeight || 1)
}

/** Scrolls a screen's list the least that shows `part` whole and clear of the list's fade, as an arrow press would. */
export function reveal(part: HTMLElement): void {
  const list = part.closest<HTMLElement>('.items')
  if (!list) return part.scrollIntoView({ block: 'nearest' })
  const style = getComputedStyle(list)
  const above = from(list, part, 'top') - Number.parseFloat(style.scrollPaddingTop)
  const below = from(list, part, 'bottom') + Number.parseFloat(style.scrollPaddingBottom)
  if (above < 0) list.scrollTop += above
  else if (below > 0) list.scrollTop += below
}
