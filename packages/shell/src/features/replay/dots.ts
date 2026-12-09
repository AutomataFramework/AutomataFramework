/** Dots closer than this, in px, to the one drawn before them are not drawn. */
const apart = 12

/**
 * The dots on a replay's line of `width` px from tick `first` to `last`: one at each tick the game marked with
 * `checkpoint()`, where it falls on the line. A mark outside the round (dropped with its head) is not drawn, nor one
 * within 12 px of the dot drawn before it. A dot is a picture, not a button.
 */
export function dotsFor(
  marks: readonly number[],
  first: number,
  last: number,
  width: number,
): { tick: number; x: number }[] {
  const dots: { tick: number; x: number }[] = []
  for (const tick of marks) {
    if (tick < first || tick > last) continue
    const x = last === first ? 0 : ((tick - first) / (last - first)) * width
    const before = dots.at(-1)
    if (before === undefined || x - before.x >= apart) dots.push({ tick, x })
  }
  return dots
}
