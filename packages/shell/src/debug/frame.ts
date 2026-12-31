import { type Box, type Size, type Spot, firstClear, isDrag, openSize, placeInside } from './place.ts'

/**
 * The debug window's frame: a slim bar that reads "Debug", which a tap or click opens or folds and a drag moves, held
 * whole inside the game's box, with `canvas` under it shown only while open. Folded, nothing but the bar is on the
 * page, so every other touch is the game's. Until it is opened or moved it keeps to a spot clear of the HUD's chips,
 * the pause button and the on-screen controls, under the top-left chip where it can; `open()` says how it is now.
 */
export function debugFrame(box: HTMLElement, canvas: HTMLCanvasElement): { open(): boolean } {
  const barHeight = matchMedia('(pointer: coarse)').matches ? 44 : 26
  const frame = document.createElement('div')
  frame.className = 'automata-debug'
  frame.dataset.film = 'still'
  frame.style.cssText = 'position:absolute;z-index:10;font:13px ui-monospace,Menlo,monospace'
  const bar = document.createElement('button')
  bar.type = 'button'
  bar.style.cssText = `display:block;width:100%;min-width:140px;height:${barHeight}px;padding:0 12px;border:0;background:#294a7a;color:#fff;font:inherit;text-align:left;white-space:nowrap;touch-action:none;cursor:grab`
  canvas.style.cssText = 'display:none;touch-action:none'
  frame.append(bar, canvas)
  box.append(frame)
  let open = false
  /** Where it was put, by a drag or when first opened; until then it keeps clear of what is on the page. */
  let placed: Spot | undefined
  let moved = false
  const relative = (element: Element): Box => {
    const [one, page] = [element.getBoundingClientRect(), box.getBoundingClientRect()]
    return { x: one.left - page.left, y: one.top - page.top, width: one.width, height: one.height }
  }
  /** Under the top-left chips, beside them, or under the pause button: the first that meets nothing (`hud.css`). */
  const clearSpot = (size: Size, area: Size): Spot => {
    const em = Number.parseFloat(getComputedStyle(box.querySelector('.automata-shell .layer') ?? box).fontSize) || 17
    const slot = box.querySelector('.automata-shell .hud .slot.top-left')
    const chips = slot ? relative(slot) : { x: 0.7 * em, y: 0.7 * em, width: 0, height: 0 }
    const pause = box.querySelector('.automata-shell [data-part=system-bar]')
    const pauseBottom = pause ? relative(pause).y + relative(pause).height : 0.7 * em + 48
    const around = [...box.querySelectorAll('.automata-shell .hud .chip, .automata-shell .touch .pad')].map(relative)
    const spots: [Spot, ...Spot[]] = [
      { x: chips.x, y: Math.max(chips.y + chips.height, 2.9 * em) + 0.4 * em },
      { x: chips.x + chips.width + 0.4 * em, y: chips.y },
      { x: area.width - size.width - 0.7 * em, y: pauseBottom + 0.4 * em },
    ]
    return firstClear(spots, size, around, area)
  }
  const show = (): void => {
    const label = `${open ? '▼' : '▶'} Debug`
    if (bar.textContent !== label) bar.textContent = label
    bar.setAttribute('aria-expanded', String(open))
    const area = { width: box.clientWidth, height: box.clientHeight }
    const size = openSize(area)
    frame.style.width = open ? `${size.width}px` : ''
    canvas.style.display = open ? 'block' : 'none'
    canvas.style.width = `${size.width}px`
    canvas.style.height = `${Math.max(0, size.height - barHeight)}px`
    const now = { width: frame.offsetWidth, height: frame.offsetHeight }
    const spot = placeInside(placed ?? clearSpot(now, area), now, area)
    if (placed || open) placed = spot
    frame.style.left = `${spot.x}px`
    frame.style.top = `${spot.y}px`
  }
  // Until it is put somewhere, it follows the page: the HUD and the controls come and go with play.
  const follow = (): void => {
    if (!placed) show()
    requestAnimationFrame(follow)
  }
  bar.addEventListener('pointerdown', (down) => {
    bar.setPointerCapture(down.pointerId)
    const from = { x: down.clientX, y: down.clientY }
    const start = { x: frame.offsetLeft, y: frame.offsetTop }
    moved = false
    const move = (event: PointerEvent): void => {
      const to = { x: event.clientX, y: event.clientY }
      moved ||= isDrag(from, to)
      if (!moved) return
      placed = { x: start.x + to.x - from.x, y: start.y + to.y - from.y }
      show()
    }
    const end = (): void => {
      bar.removeEventListener('pointermove', move)
      bar.removeEventListener('pointerup', end)
      bar.removeEventListener('pointercancel', end)
    }
    bar.addEventListener('pointermove', move)
    bar.addEventListener('pointerup', end)
    bar.addEventListener('pointercancel', end)
  })
  // A click is a tap, a mouse click or Enter; the click a drag ends with is not one.
  bar.addEventListener('click', () => {
    if (!moved) open = !open
    moved = false
    show()
  })
  new ResizeObserver(show).observe(box)
  follow()
  return { open: () => open }
}
