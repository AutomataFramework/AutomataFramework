import { watchBarAppearance } from './appearance.ts'
import { slotTranslation } from '../clear-row/row.ts'

/** Measure from the CSS anchors on each resize, so the slots return to their original places when space opens up. */
export function spaceSlots(hud: HTMLElement, placedHud: (element: HTMLElement) => void) {
  const replay = hud.querySelector('.cross')
  const slots = [
    ...hud.querySelectorAll<HTMLElement>(
      replay ? '.slot.top-right, .slot.top, .slot.top-left' : '.slot.top-right, .slot.top',
    ),
  ].toReversed()
  const onlyNewBars = watchBarAppearance(hud)
  const observed = new WeakSet<Element>()
  const sizes = new ResizeObserver((entries) => {
    for (const slot of slots) slot.style.translate = ''
    const picture = hud.getBoundingClientRect()
    const others = [...hud.querySelectorAll(replay ? '.pausebtn' : '.top-left .chip, .pausebtn, .select-pair')].map(
      (chip) => chip.getBoundingClientRect(),
    )
    for (const chip of hud.querySelectorAll('.chip:not(.temporary)'))
      if (!observed.has(chip)) {
        observed.add(chip)
        sizes.observe(chip, { box: 'border-box' })
      }
    const buttons = hud.parentElement?.querySelector('.film-buttons')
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
