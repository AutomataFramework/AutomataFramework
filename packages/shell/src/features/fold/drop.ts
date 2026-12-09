import { fadeTo } from '../theme/moves.ts'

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
  const top = heading.getBoundingClientRect().top - list.getBoundingClientRect().top
  list.scrollTop += top - Number.parseFloat(getComputedStyle(list).paddingTop)
}
