import { watchBarAppearance } from './appearance.ts'
import { slotTranslation } from '../hud-bar/row.ts'

/** Measure from the CSS anchors on each resize, so the slots return to their original places when space opens up. */
export function spaceSlots(hud: HTMLElement, placedHud: (element: HTMLElement) => void) {
  const slots = [...hud.querySelectorAll<HTMLElement>('.slot.top-right, .slot.top')].toReversed()
  const onlyNewBars = watchBarAppearance(hud)
  const observed = new WeakSet<Element>()
  const sizes = new ResizeObserver((entries) => {
    for (const slot of slots) slot.style.translate = ''
    const picture = hud.getBoundingClientRect()
    const others = [...hud.querySelectorAll('.top-left > *, [data-part=system-bar], [data-part=minimap]')]
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width && rect.height)
    for (const chip of hud.querySelectorAll('.chip:not(.temporary)'))
      if (!observed.has(chip)) {
        observed.add(chip)
        sizes.observe(chip, { box: 'border-box' })
      }
    const buttons = hud.closest('.layer')?.querySelector('.film-buttons')
    if (buttons) {
      if (!observed.has(buttons)) {
        sizes.observe(buttons)
        observed.add(buttons)
      }
      for (const button of buttons.querySelectorAll('button')) others.push(button.getBoundingClientRect())
    }
    for (const slot of slots) {
      if (!slot.childElementCount) continue
      slot.style.translate = slotTranslation(slot.getBoundingClientRect(), picture, others)
      for (const chip of slot.querySelectorAll('.chip')) others.push(chip.getBoundingClientRect())
    }
    if (!onlyNewBars(entries)) placedHud(hud)
  })
  sizes.observe(hud)
  for (const slot of hud.querySelectorAll('.slot')) sizes.observe(slot, { box: 'border-box' })
  return { destroy: () => sizes.disconnect() }
}
