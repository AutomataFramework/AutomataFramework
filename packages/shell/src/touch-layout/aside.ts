import { waapi } from 'animejs/waapi'
import type { ReadableAtom } from 'nanostores'
import { drawnBox, type Placed } from './places.ts'
import { shortBoxHeight } from './arcs.ts'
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
  const shell = box.closest('.automata-shell')!
  let current = placement
  const slides = new WeakMap<HTMLElement, ReturnType<typeof waapi.animate>>()
  let card: HTMLElement | null = null
  let lastLane: HTMLElement | null = null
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
      if (!box.closest('.motion-0') || box.clientHeight <= shortBoxHeight || box.clientWidth > 520) continue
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
    // A resize can catch the stick halfway home. Only its resting place determines the lift.
    const homes = (kind: Placed['kind']) =>
      current.controls.filter((pad) => pad.kind === kind).map((pad) => drawnBox(pad, area))
    const stick = homes('stick')
    const arc = homes('button')
    const lane = card?.parentElement
    const narrow = shell.clientWidth <= 520
    const lift = card && narrow ? Math.max(0, card.offsetHeight - 44) : 0
    if (lane) {
      lastLane = lane
      const top = Math.min(area.height, ...[...stick, ...arc].map((pad) => pad.top))
      lane.style.setProperty('--controls', area.height - top + lift + 'px')
      lane.style.setProperty('--stick-edge', Math.max(0, ...stick.map((pad) => pad.right)) + 'px')
      const edge = Math.max(0, ...arc.map((pad) => area.width - pad.left))
      const tight = area.height > shortBoxHeight && area.width - edge - (stick[0]?.right ?? 0) < 360
      lane.style.setProperty('--arc-edge', (tight && arc[0] ? area.width - arc[0].left : edge) + 'px')
    }
    move(pads('.pad.stick'), lift)
    const rect = card?.getBoundingClientRect()
    const sign = rect && { left: rect.left - area.left, right: rect.right - area.left, top: rect.top - area.top }
    move(pads('.pad.button'), !narrow && sign ? rise(arc, sign) : lift)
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
    update(next: Placement) {
      current = next
      place()
    },
    destroy() {
      stop()
      resize.disconnect()
      const lane = card?.parentElement ?? lastLane ?? shell.querySelector<HTMLElement>('.caption-lane')
      for (const name of ['--controls', '--stick-edge', '--arc-edge']) lane?.style.removeProperty(name)
    },
  }
}
