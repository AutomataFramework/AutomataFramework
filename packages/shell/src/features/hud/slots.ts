import { slotPlace } from '../clear-row/row.ts'

/** Measure from the CSS anchors on each resize, so the slots return to their original places when space opens up. */
export function spaceSlots(hud: HTMLElement, placedHud: (element: HTMLElement) => void) {
  const slots = [...hud.querySelectorAll<HTMLElement>('.slot.top-right, .slot.top')].toReversed()
  let previous: DOMRect | undefined
  const sizes = new ResizeObserver(() => {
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
    // A temporary bar can shift its neighbours. Ignore that shift, but always measure a new or resized HUD.
    const resized = previous?.width !== picture.width || previous.height !== picture.height
    if (resized || !hud.querySelector('.temporary')) {
      placedHud(hud)
      previous = picture
    }
  })
  sizes.observe(hud)
  for (const slot of hud.querySelectorAll('.slot, .chip')) sizes.observe(slot, { box: 'border-box' })
  // The game keeps drawing under menus. Keep the last measurement until the next HUD lays out.
  return { destroy: () => sizes.disconnect() }
}
