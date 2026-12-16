// Every box the buttons for a thing must keep clear of, measured where it is drawn now, in the safe box's own pixels
// (step 10a): the touch buttons, the HUD's chips, and the widths of the buttons themselves, for `barPlace`.
import type { Rect } from '../touch-places/places.ts'

/** What was measured: the safe box's size and place, the touch buttons and their boxes, the chips and the widths. */
export type Measured = {
  safe: DOMRect
  pads: HTMLElement[]
  controls: Rect[]
  chips: Rect[]
  widths: number[]
  more: number
  next: number
}

/** Measures inside `box` (the buttons' own layer, as big as the safe box) and the shell around it. */
export function measure(box: HTMLElement): Measured {
  const safe = box.getBoundingClientRect()
  const shell = box.closest('.automata-shell') ?? document
  const boxOf = (part: Element): Rect => {
    const r = part.getBoundingClientRect()
    return { left: r.left - safe.left, top: r.top - safe.top, right: r.right - safe.left, bottom: r.bottom - safe.top }
  }
  const pads = [...shell.querySelectorAll<HTMLElement>('.touch .pad')]
  const width = (name: string): number => box.querySelector<HTMLElement>(`.bar .${name}`)?.offsetWidth ?? 0
  return {
    safe,
    pads,
    controls: pads.map(boxOf),
    chips: [...shell.querySelectorAll('.hud .chip')].map(boxOf),
    widths: [...box.querySelectorAll<HTMLElement>('.bar .act')].map((one) => one.offsetWidth),
    more: width('more'),
    next: width('next'),
  }
}
