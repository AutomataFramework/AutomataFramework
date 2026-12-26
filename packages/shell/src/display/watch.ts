import { type ActionRow, barRoom } from '../events/row.ts'
import type { SafeBox } from '../page/safe-box.ts'
import { type Placed, type Rect, drawnBox, gridPx } from '../touch-layout/places.ts'
import { outward, uncoveredBox } from './box.ts'

/** The HUD fills the safe box. Take its chips only after spaceSlots has moved them. */
function standingChips(hud: HTMLElement) {
  const origin = hud.getBoundingClientRect()
  const chips: Rect[] = []
  let band = 0
  for (const chip of hud.querySelectorAll('.chip:not(.temporary)')) {
    const { left, top, right, bottom, width, height } = chip.getBoundingClientRect()
    if (!width || !height) continue
    if (chip.closest('.bottom, .bottom-left, .bottom-right')) {
      chips.push({
        left: left - origin.left,
        top: top - origin.top,
        right: right - origin.left,
        bottom: bottom - origin.top,
      })
    } else band = Math.max(band, bottom - origin.top)
  }
  return { chips, band }
}

export function watchUncovered(box: HTMLElement, publish: (box: SafeBox) => void) {
  let hud: ReturnType<typeof standingChips> | undefined
  let row: ActionRow | undefined
  let previous = ''
  let searches = 0
  return {
    invalidate: () => {
      previous = ''
    },
    row: () => row,
    searches: () => searches,
    placed(element: HTMLElement): void {
      if (!box.querySelector('.filming')) hud = standingChips(element)
    },
    clearHud(): void {
      hud = undefined
    },
    update(safe: SafeBox, canvas: SafeBox, controls: Placed[], touch = false): void {
      const x = canvas.left - safe.left
      const y = canvas.top - safe.top
      const picture = {
        left: Math.max(0, x),
        top: Math.max(0, y),
        right: Math.min(safe.width, x + canvas.width),
        bottom: Math.min(safe.height, y + canvas.height),
      }
      const area = outward(picture)
      const boxes = controls.map((control) => drawnBox(control, safe))

      const buttons = box.querySelector('.film-buttons')
      const saves = buttons ? buttons.getBoundingClientRect().bottom - box.getBoundingClientRect().top - safe.top : 0
      const bottom = Math.ceil(Math.max(hud?.band ?? 0, saves))
      const standing = [...(hud?.chips ?? [])]
      if (bottom > 0 && bottom + gridPx > area.top) standing.push({ ...area, top: Math.min(area.top, bottom), bottom })
      const probe = touch && box.querySelector('.act-measure')
      row = probe ? barRoom(safe, boxes, standing, probe.getBoundingClientRect().height) : undefined
      if (row?.kept) boxes.push(...row.slots)
      boxes.push(...standing)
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
