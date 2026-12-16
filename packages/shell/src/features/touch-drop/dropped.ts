// Where a control the layout editor moves is kept, so it is drawn where the finger put it (critic C's I1, criterion 16).
import { distance2D } from '@automataframework/core'
import type { TouchPlace } from '../settings/settings.ts'
import { type Box, type Placed, drawnBox, gridPx, moved, pauseOf, shown } from '../touch-places/places.ts'

/** How many times its distances a layout is drawn: as `grown` scales them, by the most grown control. */
const scaled = (drawn: Placed[], all: Placed[]): number =>
  Math.max(...drawn.map((one, i) => one.place.size / (all[i]?.place.size ?? one.place.size)))

/**
 * Where control `index` is kept so it is drawn with its middle at `x`, `y`: as far again as the layout is shown smaller
 * (`shown` draws every distance `by` times). The size it is shown at can change with the move, so a few tries, nearest
 * wins.
 */
export function dropped(controls: Placed[], index: number, x: number, y: number, box: Box, grid = gridPx): TouchPlace {
  const at = (by: number): Placed[] =>
    controls.map((one, i) => (i === index ? { ...one, place: moved(one.place, x, y, box, grid, by) } : one))
  const looked = (all: Placed[]): { all: Placed[]; far: number; by: number } => {
    const drawn = shown(all, box, pauseOf(box))
    const { left, top, right, bottom } = drawnBox(drawn[index] ?? all[index]!, box)
    return {
      all,
      far: distance2D({ x: (left + right) / 2, y: (top + bottom) / 2 }, { x, y }),
      by: scaled(drawn, all),
    }
  }
  let [best, by] = [looked(at(1)), looked(controls).by]
  for (let tries = 0; tries < 3; tries += 1) {
    const tried = looked(at(by))
    if (tried.far < best.far) best = tried
    by = tried.by
  }
  return best.all[index]?.place ?? controls[index]!.place
}
