import { watchBarAppearance } from '../hud-bar/appearance.ts'
import { slotPlace } from '../clear-row/row.ts'

/** Measure from the CSS anchors on each resize, so the slots return to their original places when space opens up. */
export function spaceSlots(hud: HTMLElement, placedHud: (element: HTMLElement) => void) {
  const slots = [...hud.querySelectorAll<HTMLElement>('.slot.top-right, .slot.top')].toReversed()
  const onlyNewBars = watchBarAppearance(hud)
  const sizes = new ResizeObserver((entries) => {
    for (const slot of slots) slot.style.translate = ''
    const picture = hud.getBoundingClientRect()
    const others = [...hud.querySelectorAll('.top-left .chip, .pausebtn')].map((chip) => chip.getBoundingClientRect())
    for (const slot of slots) {
      if (!slot.childElementCount) continue
      const anchor = slot.getBoundingClientRect()
      const placed = slotPlace(anchor, picture, others)
      if (placed) slot.style.translate = `${placed.left - anchor.left}px ${placed.top - anchor.top}px`
      for (const chip of slot.children) others.push(chip.getBoundingClientRect())
    }
    if (!onlyNewBars(entries)) placedHud(hud)
  })
  sizes.observe(hud)
  for (const slot of hud.querySelectorAll('.slot, .chip')) sizes.observe(slot, { box: 'border-box' })
  // The game keeps drawing under menus. The navigator clears the measurement on entry to bare play.
  return { destroy: () => sizes.disconnect() }
}
