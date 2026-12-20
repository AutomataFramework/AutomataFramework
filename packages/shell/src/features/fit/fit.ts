// Fitting the picture to the game's box (step 10c): the part always seen whole inside the safe box, above a replay's
// bar and, on an upright touch screen, above the thumbs; the page's one door to the stage's `fit`.
import type { ReadableAtom } from 'nanostores'
import { type SafeBox, openSafeBox } from '../safe-box/safe-box.ts'
import { type Placed, thumbRoom } from '../touch-places/places.ts'
import { watchUncovered } from '../uncovered-view/watch.ts'

type Place = { left: number; top: number; width: number; height: number }
type View = { left: number; top: number; right: number; bottom: number }
/** The stage as the page fits it (`openStage2D`): `keep` is where the part always seen must be whole. */
type Stage = {
  canvas: HTMLElement
  fit(width: number, height: number, keep?: Place): void
  view(): { scale: number; canvas: Place; view: View }
}

/**
 * Shows the picture filling the box, the part always seen whole inside the safe box. In a replay the picture fills
 * the room above the bar, which sits under it. With `thumbs` (an upright touch screen's controls) the part always
 * seen sits above them whenever it still fits at the same scale.
 */
export function fitAboveBar(box: HTMLElement, stage: Stage, safe: SafeBox, thumbs = 0): void {
  const bar = box.querySelector<HTMLElement>('.replay-bar')
  const gap = box.clientHeight < 300 ? 4 : 8
  // With the bar, the picture ends above it, and the bar above the safe box's bottom.
  const room = bar ? safe.top + safe.height - bar.offsetHeight - gap * 2 : box.clientHeight
  const keep = { ...safe, height: Math.max(1, Math.min(safe.top + safe.height, room) - safe.top) }
  stage.fit(box.clientWidth, room, keep)
  if (!bar && thumbs > 0 && thumbs < keep.height) {
    const full = stage.view().scale
    stage.fit(box.clientWidth, room, { ...keep, height: keep.height - thumbs })
    if (stage.view().scale < full) stage.fit(box.clientWidth, room, keep)
  }
  // The two rows need 48px + 44px and 1.2em of spacing at the largest text size.
  box.style.setProperty('--save-layout', room - safe.top < 120 ? 'flex' : 'grid')
  box.style.setProperty('--replay-height', `${room}px`)
  box.style.setProperty('--replay-top', `${room + gap}px`)
}

/** The touch controls as drawn, and whether they show: what they take at the bottom of an upright touch screen. */
type Thumbs = { drawn: ReadableAtom<Placed[]>; shown: ReadableAtom<boolean> }

/**
 * Opens the box's safe box (`page`: the box is the page itself) and fits the picture now and again whenever the box,
 * its safe box or the thumbs' room change; `view()` goes on the test API. Gives the fit, for a replay to call, the safe
 * box, and a way to hand it the touch controls once they are made.
 */
export function fitStage(
  box: HTMLElement,
  stage: Stage & { uncovered(box?: Place): void },
  page: boolean,
  api: { view(): unknown },
) {
  const { safeBox } = openSafeBox(box, page)
  const uncovered = watchUncovered(box, stage.uncovered)
  let touch: Thumbs | undefined
  const thumbs = (): number =>
    touch?.shown.get() && box.clientHeight > box.clientWidth ? thumbRoom(touch.drawn.get(), safeBox.get()) : 0
  const update = (): void => {
    const shown = touch?.shown.get() && !box.querySelector('.replay-bar')
    uncovered.update(safeBox.get(), stage.view().canvas, shown && touch ? touch.drawn.get() : [], !!shown)
  }
  const fit = (): void => {
    if (box.querySelector('.film-bar')) return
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
  return {
    actionRow: { update, read: uncovered.row },
    fit,
    clearHud(): void {
      uncovered.clearHud()
      update()
    },
    safeBox,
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
