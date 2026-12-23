// Which part of a newly drawn screen takes the focus, for keys and a pad. Split out of `navigate` (the owner's word of
// 2026-12-09 14:23 UTC: split, never raise).
import { viewButtons } from '../navigation/ask-first.ts'
import { reveal } from '../replay/fold/drop.ts'

/**
 * Focuses the screen drawn in `root`: the part the player focused since it opened, left where it is (a click, Tab, a
 * press that came before the screen's first frame); else the button at `keptAt`, given back; else its first part.
 * `opened` is what had the focus when the screen opened.
 */
export function focusDrawnScreen(root: HTMLElement, opened: Element | null, keptAt: number): void {
  const now = document.activeElement
  if (now !== opened && root.querySelector('.view')?.contains(now)) return
  const kept = keptAt > 0 ? (viewButtons(root)[keptAt] as HTMLButtonElement | undefined) : undefined
  // A part given back low in a long list is scrolled clear of the list's fade, as an arrow press would.
  if (kept && !kept.disabled) return (kept.focus({ preventScroll: true }), reveal(kept))
  root
    .querySelector<HTMLElement>('button.item:enabled, button.key:enabled, button.step:enabled, .splash')
    ?.focus({ preventScroll: true })
}
