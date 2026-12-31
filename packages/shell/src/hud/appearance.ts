/** Only a newly visible bar moving its own slot can skip a measurement. Other chips, the HUD
 * itself and a bar disappearing all need their new positions read in the same pass. */
export function watchBarAppearance(hud: HTMLElement) {
  let previous = new Set<Element>()
  return (entries: ResizeObserverEntry[]): boolean => {
    const bars = new Set(hud.querySelectorAll('.temporary'))
    const added = new Set<Element>()
    for (const bar of bars) {
      if (previous.has(bar)) continue
      for (let parent = bar.parentElement; parent && parent !== hud; parent = parent.parentElement) added.add(parent)
    }
    const removed = [...previous].some((bar) => !bars.has(bar))
    previous = bars
    return !removed && entries.every(({ target }) => added.has(target))
  }
}
