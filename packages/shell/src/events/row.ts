import { type Box, type Rect, gapBetween } from '../touch-layout/places.ts'

export const touchHeight = 48
export const touchWidth = 88
const widest = 120
// Eight clear pixels plus the two painted edges.
const gap = 12
export type ActionRow = { slots: Rect[]; kept: boolean }

/** Reserve the fullest row before anything comes into reach. Slot zero is nearest the thumb. */
export function barRoom(box: Box, controls: Rect[], chips: Rect[], height: number): ActionRow {
  const upright = box.height > box.width
  const things = [...controls, ...chips]
  const right = box.width - gap
  const bottom = box.height - gap
  const above = controls.filter((rect) => rect.left + rect.right > box.width).map((rect) => rect.top - gap)
  function slots(count: number, end: number, base: number): Rect[] {
    return Array.from({ length: count + 1 }, (_, index) => {
      const x = end - (upright ? 0 : index * (widest + gap))
      const y = base - (upright ? index * (height + gap) : 0)
      return { left: x - (index === count ? touchWidth : widest), right: x, top: y - height, bottom: y }
    })
  }
  // In the shortest landscape box leave the middle of the picture open for the marker targets.
  for (let count = !upright && box.height <= 183 ? 1 : 2; count > 0; count--) {
    let end = right
    for (;;) {
      const row = slots(count, end, upright ? Math.min(bottom, ...above) : bottom)
      if (row.some((rect) => rect.left < gap || rect.top < gap)) break
      const blocked = things.filter((thing) => row.some((rect) => gapBetween(thing, rect) < gap))
      if (!blocked.length) return { slots: row, kept: true }
      if (upright) break
      end = Math.min(end - 1, ...blocked.map((rect) => rect.left - gap))
    }
  }
  return { slots: slots(1, right, bottom), kept: false }
}
