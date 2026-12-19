import type { SafeBox } from '../safe-box/safe-box.ts'
import { type Placed, type Rect, drawnBox } from '../touch-places/places.ts'
import { outward, uncoveredBox } from './box.ts'

/** The HUD fills the safe box. Take its chips only after spaceSlots has moved them. */
function standing(hud: HTMLElement) {
  const origin = hud.getBoundingClientRect()
  const chips: Rect[] = []
  let band = 0
  for (const chip of hud.querySelectorAll('.chip:not(.temporary)')) {
    const { left, top, right, bottom, width, height } = chip.getBoundingClientRect()
    if (!width || !height) continue
    if (chip.closest('.bottom, .bottom-left, .bottom-right')) {
      chips.push(
        outward({
          left: left - origin.left,
          top: top - origin.top,
          right: right - origin.left,
          bottom: bottom - origin.top,
        }),
      )
    } else band = Math.max(band, bottom - origin.top)
  }
  return { chips, band }
}

export function watchUncovered(box: HTMLElement, publish: (box: SafeBox) => void) {
  let hud: ReturnType<typeof standing> | undefined
  let previous = ''
  let searches = 0
  return {
    searches: () => searches,
    placed(element?: HTMLElement): void {
      // A temporary bar may push another chip down. Keep the previous layout through its fade.
      if (hud && element?.querySelector('.temporary')) return
      hud = element && standing(element)
    },
    update(safe: SafeBox, canvas: SafeBox, controls: Placed[]): void {
      const x = canvas.left - safe.left
      const y = canvas.top - safe.top
      const picture = {
        left: Math.max(0, x),
        top: Math.max(0, y),
        right: Math.min(safe.width, x + canvas.width),
        bottom: Math.min(safe.height, y + canvas.height),
      }
      const area = outward(picture)
      const boxes = controls.map((control) => outward(drawnBox(control, safe)))
      if (hud) boxes.push(...hud.chips)
      const buttons = box.querySelector('.film-buttons')
      const saves = buttons ? buttons.getBoundingClientRect().bottom - box.getBoundingClientRect().top - safe.top : 0
      const bottom = Math.ceil(Math.max(hud?.band ?? 0, saves))
      if (bottom > area.top) boxes.push({ ...area, bottom })
      const key = JSON.stringify([safe.left, safe.top, picture, boxes])
      if (previous === key) return
      previous = key
      searches++
      const clear = uncoveredBox(area, boxes)
      // Outward rounding for the sweep must not expose a fraction of a notch or a canvas margin.
      const left = Math.max(picture.left, clear.left)
      const top = Math.max(picture.top, clear.top)
      publish({
        left: safe.left + left,
        top: safe.top + top,
        width: Math.min(picture.right, clear.right) - left,
        height: Math.min(picture.bottom, clear.bottom) - top,
      })
    },
  }
}
