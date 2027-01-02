import { waapi } from 'animejs/waapi'
import type { ReadableAtom } from 'nanostores'
import { drawnBox, type Placed, type Rect } from './places.ts'
import { shortBoxHeight } from './arcs.ts'
import { easeOf } from '../theme/moves.ts'

type Bounds = Pick<DOMRect, 'left' | 'right' | 'bottom'>

/** Unshifted bounds keep the result stable across resizes and during the slide. */
export function rise(group: Bounds[], card: Pick<DOMRect, 'left' | 'right' | 'top'>): number {
  const hits = group.filter((pad) => pad.right > card.left - 8 && pad.left < card.right + 8)
  return Math.ceil(Math.max(0, ...hits.map((pad) => pad.bottom - card.top + 8)))
}

export type ClearPlace = (home: Rect, bounds: Rect, obstacles: Rect[], shrink?: boolean) => Rect
type Placement = {
  clearPlace: ClearPlace
  placedButtons(boxes: Map<Placed, Rect>): void
  store: ReadableAtom<HTMLElement | null>
  controls: readonly Placed[]
  floating: boolean
}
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
  function resetButtons() {
    for (const pad of pads(':scope[data-standard] > .pad.button')) {
      pad.style.marginLeft = pad.style.marginTop = ''
      pad.style.removeProperty('--button-size')
    }
  }
  function place() {
    const area = box.getBoundingClientRect()
    // A resize can catch the stick halfway home. Only its resting place determines the lift.
    const homes = (kind: Placed['kind']) =>
      current.controls.filter((pad) => pad.kind === kind).map((pad) => drawnBox(pad, area))
    const stick = homes('stick')
    const disc = box.querySelector<HTMLElement>('[data-standard] [data-part=stick]')
    if (disc && stick.length) {
      const edge = parseFloat(getComputedStyle(box).getPropertyValue('--pad')) + 2
      const side = disc.offsetWidth
      stick[0] = { left: edge, right: edge + side, top: area.height - edge - side, bottom: area.height - edge }
    }
    const lane = card?.parentElement
    const narrow = shell.clientWidth <= 520
    const adaptive = cluster?.querySelector('[data-part=interact], [data-part=quick]')
    const lift = card && narrow && !adaptive ? Math.max(0, card.offsetHeight - 44) : 0
    if (!cluster) resetButtons()
    const buttons = new Map<Placed, Rect>()
    const arc = cluster ? arrange(cluster, area, stick, buttons) : homes('button')
    current.placedButtons(buttons)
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
    if (box.hasAttribute('data-standard'))
      move(pads(':scope > .pad.button'), !narrow && sign && !adaptive ? rise(arc, sign) : lift)
  }
  function arrange(cluster: HTMLElement, area: DOMRect, stick: Rect[], placedButtons: Map<Placed, Rect>) {
    const bounds = { left: 8, top: 8, right: area.width - 8, bottom: area.height - 8 }
    const standard = box.hasAttribute('data-standard')
    const rtl = standard && getComputedStyle(box).direction === 'rtl'
    const relative = (rect: DOMRect) => ({
      left: rect.left - area.left,
      top: rect.top - area.top,
      right: rect.right - area.left,
      bottom: rect.bottom - area.top,
    })
    const mirror = ({ left, right, ...rest }: Rect) => ({ ...rest, left: area.width - right, right: area.width - left })
    const fixed = shell.querySelectorAll(
      '[data-part=system-bar], [data-part=stats], [data-part=objective], [data-part=minimap]',
    )
    const obstacles = Array.from(fixed, (node) => node.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0)
      .map(relative)
    obstacles.push(...(rtl ? stick.map(mirror) : stick))
    cluster.style.translate = ''
    const rect = relative(cluster.getBoundingClientRect())
    const buttons = pads(':scope > .pad.button')
    if (!standard) {
      const saved = buttons.map((pad) => relative(pad.getBoundingClientRect()))
      const placed = current.clearPlace(rect, bounds, [...obstacles, ...saved], false)
      cluster.style.translate = `${placed.left - rect.left}px ${placed.top - rect.top}px`
      return [placed, ...saved]
    }
    obstacles.push(rect)
    const arc = [rect]
    for (const pad of buttons) {
      const control = current.controls[Number(pad.dataset['index'])]!
      const home = drawnBox(control, area)
      const placed = current.clearPlace(rtl ? mirror(home) : home, bounds, obstacles)
      obstacles.push(placed)
      arc.push(placed)
      placedButtons.set(control, placed)
      pad.style.marginLeft = (placed.left + placed.right - home.left - home.right) / 2 + 'px'
      pad.style.marginTop = (placed.top + placed.bottom - home.top - home.bottom) / 2 + 'px'
      pad.style.setProperty('--button-size', placed.right - placed.left + 'px')
    }
    return rtl ? arc.map(mirror) : arc
  }
  // Moving the caption can resize its lane. Apply a resize outside the observer delivery loop.
  let frame = 0
  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(place)
  })
  resize.observe(box)
  let cluster: HTMLElement | null = null
  function watch() {
    if (cluster) resize.unobserve(cluster)
    cluster = box.querySelector('[data-part=arc]')
    if (cluster) resize.observe(cluster)
    place()
  }
  const moved = new MutationObserver(watch)
  moved.observe(box, { childList: true })
  moved.observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] })
  watch()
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
      resetButtons()
      stop()
      moved.disconnect()
      resize.disconnect()
      cancelAnimationFrame(frame)
      const lane = card?.parentElement ?? lastLane ?? shell.querySelector<HTMLElement>('.caption-lane')
      for (const name of ['--controls', '--stick-edge', '--arc-edge']) lane?.style.removeProperty(name)
    },
  }
}
