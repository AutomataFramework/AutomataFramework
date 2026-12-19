import { waapi } from 'animejs/waapi'
import type { ReadableAtom } from 'nanostores'
import { drawnBox, type Placed } from '../touch-places/places.ts'
import { shortBoxHeight } from '../touch-arcs/arcs.ts'
import { easeOf } from '../theme/moves.ts'

type Bounds = Pick<DOMRect, 'left' | 'right' | 'bottom'>

/** Unshifted bounds keep the result stable across resizes and during the slide. */
export function rise(group: Bounds[], card: Pick<DOMRect, 'left' | 'right' | 'top'>): number {
  const hits = group.filter((pad) => pad.right > card.left - 8 && pad.left < card.right + 8)
  return Math.ceil(Math.max(0, ...hits.map((pad) => pad.bottom - card.top + 8)))
}

type Placement = { store: ReadableAtom<HTMLElement | null>; controls: readonly Placed[]; floating: boolean }
export function aside(box: HTMLElement, placement: Placement | null) {
  if (!placement) return
  let current = placement
  const slides = new WeakMap<HTMLElement, ReturnType<typeof waapi.animate>>()
  let card: HTMLElement | null = null
  const pads = (kind: string) => [...box.querySelectorAll<HTMLElement>(kind)]
  function move(group: HTMLElement[], up: number) {
    for (const pad of group) {
      if (current.floating && pad.classList.contains('stick')) {
        slides.get(pad)?.revert()
        pad.style.translate = ''
        continue
      }
      const to = up ? `0px ${-up}px` : '0px'
      if ((pad.style.translate || '0px') === to) continue
      const from = getComputedStyle(pad).translate
      pad.style.translate = to
      if (!box.closest('.motion-0') || box.clientHeight <= shortBoxHeight) continue
      const slide = waapi.animate(pad, {
        translate: [from === 'none' ? '0px 0px' : from, to],
        duration: 200,
        ease: easeOf('ease'),
        onComplete: (finished) => void finished.revert(),
      })
      slides.set(pad, slide)
    }
  }
  function place() {
    const area = box.getBoundingClientRect()
    const short = area.height <= shortBoxHeight
    // A resize can catch the stick halfway home. Only its resting place determines the lift.
    const homes = (kind: Placed['kind']) =>
      current.controls.filter((pad) => pad.kind === kind).map((pad) => drawnBox(pad, area))
    const stick = homes('stick')
    const arc = homes('button')
    if (card) {
      const inset = 0.7 * parseFloat(getComputedStyle(card).fontSize)
      card.style.left = short ? `${Math.max(inset, ...stick.map((pad) => pad.right + 8))}px` : ''
      card.style.right = short ? `${Math.max(inset, ...arc.map((pad) => area.width - pad.left + 8))}px` : ''
    }
    const rect = !short && card?.getBoundingClientRect()
    const sign = rect && { left: rect.left - area.left, right: rect.right - area.left, top: rect.top - area.top }
    move(pads('.pad.stick'), sign ? rise(stick, sign) : 0)
    move(pads('.pad.button'), sign ? rise(arc, sign) : 0)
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
      if (next) current = next
      place()
    },
    destroy() {
      stop()
      resize.disconnect()
      if (card) card.style.left = card.style.right = ''
    },
  }
}
