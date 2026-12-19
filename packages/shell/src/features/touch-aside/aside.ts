import { waapi } from 'animejs/waapi'
import type { ReadableAtom } from 'nanostores'
import { shortBoxHeight } from '../touch-arcs/arcs.ts'
import { easeOf } from '../theme/moves.ts'

type Bounds = Pick<DOMRect, 'left' | 'right' | 'bottom'>

/** Unshifted bounds keep the result stable across resizes and during the slide. */
export function rise(group: Bounds[], card: Pick<DOMRect, 'left' | 'right' | 'top'>): number {
  const hits = group.filter((pad) => pad.right > card.left - 8 && pad.left < card.right + 8)
  return Math.ceil(Math.max(0, ...hits.map((pad) => pad.bottom - card.top + 8)))
}

type Placement = { store: ReadableAtom<HTMLElement | null>; floating: boolean }
export function aside(box: HTMLElement, placement: Placement | null) {
  if (!placement) return
  let { floating } = placement
  const slides = new WeakMap<HTMLElement, ReturnType<typeof waapi.animate>>()
  let card: HTMLElement | null = null
  const pads = (kind: string) => [...box.querySelectorAll<HTMLElement>(kind)]
  function move(group: HTMLElement[], up: number) {
    for (const pad of group) {
      if (floating && pad.classList.contains('stick')) {
        slides.get(pad)?.revert()
        pad.style.translate = ''
        continue
      }
      const to = up ? `0px ${-up}px` : '0px'
      if ((pad.style.translate || '0px') === to) continue
      const from = getComputedStyle(pad).translate
      pad.style.translate = to
      if (box.closest('.motion-0') && box.clientHeight > shortBoxHeight)
        slides.set(
          pad,
          waapi.animate(pad, {
            translate: [from === 'none' ? '0px 0px' : from, to],
            duration: 200,
            ease: easeOf('ease'),
            onComplete: (slide) => void slide.revert(),
          }),
        )
    }
  }
  function place() {
    const stick = pads('.pad.stick')
    const arc = pads('.pad.button')
    const area = box.getBoundingClientRect()
    const short = area.height <= shortBoxHeight
    const bounds = (pad: HTMLElement) => {
      const { left, right, height } = pad.getBoundingClientRect()
      return { left, right, bottom: area.top + parseFloat(getComputedStyle(pad).top) + height / 2 }
    }
    if (card) {
      const inset = 0.7 * parseFloat(getComputedStyle(card).fontSize)
      card.style.left = short ? `${Math.max(inset, ...stick.map((pad) => bounds(pad).right - area.left + 8))}px` : ''
      card.style.right = short ? `${Math.max(inset, ...arc.map((pad) => area.right - bounds(pad).left + 8))}px` : ''
    }
    const rect = !short && card?.getBoundingClientRect()
    for (const group of [stick, arc]) move(group, rect ? rise(group.map(bounds), rect) : 0)
  }
  const resize = new ResizeObserver(place)
  resize.observe(box)
  const stop = placement.store.subscribe((next) => {
    if (card) resize.unobserve(card)
    card = next
    if (card) resize.observe(card)
    place()
  })
  return {
    update(next: Placement | null) {
      floating = !!next?.floating
      place()
    },
    destroy() {
      stop()
      resize.disconnect()
      if (card) card.style.left = card.style.right = ''
    },
  }
}
