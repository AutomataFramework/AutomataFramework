// Every box the buttons for a thing must keep clear of, measured where it is drawn now, in the safe box's own pixels
// (step 10a): the touch buttons, the HUD's chips, and the sizes of the buttons and Hold chips, for `barPlace`.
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
  /** A Hold chip's size (keys or a pad; 0 by 0 before one is drawn). */
  hold: { width: number; height: number }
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
  // The pill outline and ring edge are painted outside their layout boxes.
  const pill = box.querySelector('.bar .act')
  const outline = pill ? parseFloat(getComputedStyle(pill).outlineWidth) : 0
  const controls = pads.map((pad) => {
    const style = getComputedStyle(pad)
    const edge = parseFloat(style.getPropertyValue('--ring-edge'))
    const focus = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
    const inset = outline + Math.max(edge, focus)
    const { left, top, right, bottom } = boxOf(pad)
    return { left: left - inset, top: top - inset, right: right + inset, bottom: bottom + inset }
  })
  const hop = box.querySelector<HTMLElement>('.hold-size')
  const width = (name: string): number =>
    box.querySelector<HTMLElement>(`.bar .${name}`)?.getBoundingClientRect().width ?? 0
  return {
    safe,
    pads,
    controls,
    chips: [...shell.querySelectorAll('.hud .chip')].map(boxOf),
    widths: [...box.querySelectorAll<HTMLElement>('.bar .act')].map((one) => one.getBoundingClientRect().width),
    more: width('more'),
    next: width('next'),
    hold: { width: hop?.getBoundingClientRect().width ?? 0, height: hop?.getBoundingClientRect().height ?? 0 },
  }
}
