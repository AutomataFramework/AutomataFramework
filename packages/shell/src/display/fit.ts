// Fitting the picture to the game's box (step 10c): the part always seen whole inside the safe box, above a replay's
// bar and, on an upright touch screen, above the thumbs; the page's one door to the stage's `fit`.
import type { Stage } from '@automataframework/core'
import type { ReadableAtom } from 'nanostores'
import type { Host } from '../host/host.ts'
import type { SafeBox } from '../page/safe-box.ts'
import { type Placed, type Rect, drawnBox, thumbRoom } from '../touch-layout/places.ts'
import { watchUncovered } from './watch.ts'

const buttonHandlers = new WeakMap<Host['actionRow'], (boxes: Map<Placed, Rect>) => void>()

export function placedButtonsFor(actionRow: Host['actionRow']) {
  return buttonHandlers.get(actionRow)!
}

/**
 * Shows the picture filling the box, the part always seen whole inside the safe box. In a replay the picture fills
 * the room above the bar, which sits under it. With `thumbs` (an upright touch screen's controls) the part always
 * seen sits above them whenever it still fits at the same scale.
 */
export function fitAboveBar(
  box: HTMLElement,
  stage: Pick<Stage, 'fit'> & { view(): Pick<ReturnType<Stage['view']>, 'scale'> },
  safe: SafeBox,
  thumbs = 0,
): void {
  const bar = box.querySelector<HTMLElement>('.replay-bar')
  const gap = box.clientWidth >= 700 && box.clientHeight > 420 ? 16 : 8
  // With the bar, the picture ends above it, and the bar above the safe box's bottom.
  const room = bar ? safe.top + safe.height - bar.offsetHeight - gap * 2 : box.clientHeight
  const keep = { ...safe, height: Math.max(1, Math.min(safe.top + safe.height, room) - safe.top) }
  stage.fit(box.clientWidth, room, keep)
  if (!bar && thumbs > 0 && thumbs < keep.height) {
    const full = stage.view().scale
    stage.fit(box.clientWidth, room, { ...keep, height: keep.height - thumbs })
    if (stage.view().scale < full) stage.fit(box.clientWidth, room, keep)
  }
  box.style.setProperty('--replay-gap', `${gap}px`)
  box.style.setProperty('--replay-height', `${room}px`)
  box.style.setProperty('--replay-top', `${room + gap}px`)
}

/** The touch controls as drawn, and whether they show: what they take at the bottom of an upright touch screen. */
type Thumbs = { drawn: ReadableAtom<Placed[]>; shown: ReadableAtom<boolean> }

/**
 * Fits the picture whenever the box, its safe area or the thumbs' room changes.
 * Exposes the view on the test API and lets replays and touch controls request a new fit.
 */
export function fitStage(
  box: HTMLElement,
  stage: Pick<Stage, 'fit' | 'view' | 'setUncoveredArea'>,
  safeBox: ReadableAtom<SafeBox>,
  api: { view(): unknown },
  recovering: () => boolean,
) {
  const uncovered = watchUncovered(box, (area) => stage.setUncoveredArea(area))
  let buttons = new Map<Placed, Rect>()
  let touch: Thumbs | undefined
  const thumbs = (): number =>
    touch?.shown.get() && box.clientHeight > box.clientWidth ? thumbRoom(touch.drawn.get(), safeBox.get()) : 0
  const update = (): void => {
    if (recovering()) return
    const shown = touch?.shown.get() && !box.querySelector('.replay-bar')
    const safe = safeBox.get()
    const controls = shown && touch ? touch.drawn.get() : []
    // The standard arc can shift or shrink extra buttons after fitting their home positions.
    const boxes = controls.map((control) => buttons.get(control) ?? drawnBox(control, safe))
    uncovered.update(safe, stage.view().canvas, boxes, !!shown)
  }
  const fit = (): void => {
    // A dialog hides the film's bar before a stopped film has ended, so ask the shell, not the bar.
    if (recovering() || box.querySelector('.filming')) return
    fitAboveBar(box, stage, safeBox.get(), thumbs())
    update()
  }
  new ResizeObserver(fit).observe(box)
  safeBox.listen(fit)
  fit()
  api.view = () => {
    const now = stage.view()
    const at = box.getBoundingClientRect()
    return {
      ...now,
      searches: uncovered.searches(),
      canvas: { ...now.canvas, left: at.left + now.canvas.left, top: at.top + now.canvas.top },
    }
  }
  const actionRow = { update, read: uncovered.row }
  buttonHandlers.set(actionRow, (boxes) => {
    buttons = boxes
    update()
  })
  return {
    refit() {
      uncovered.invalidate()
      fit()
    },
    actionRow,
    fit,
    clearHud(): void {
      uncovered.clearHud()
      update()
    },
    placedHud(element: HTMLElement): void {
      uncovered.placed(element)
      update()
    },
    thumbs(controls: Thumbs): void {
      touch = controls
      controls.drawn.listen(fit)
      controls.shown.listen(fit)
      fit()
    },
  }
}
