type Box = { left: number; top: number; right: number; bottom: number }
type Size = Record<'wanted' | 'least' | 'gap', number> & { high?: number }

/**
 * Where the pop-ups sit on `stage`, at its bottom middle `gap` from the edge, clear of every control: between those
 * each side if that leaves `least`, else `wanted` wide and above them; if pop-ups `high` tall have no room there, a
 * column in the widest room between the controls. Boxes are as the page measures. A screen's `card` says how `tall`
 * it and the pop-ups under it would be.
 */
export function popupsPlace(
  stage: Box,
  things: Box[],
  { wanted, least, gap, high = 0 }: Size,
  card?: Box & { tall: number },
) {
  const middle = (stage.left + stage.right) / 2
  // A screen that cannot fit with the pop-ups under it keeps its buttons whole: they go to its wider side, if 4em wide.
  const side = card ? Math.max(card.left - stage.left, stage.right - card.right) : 0
  const left = card && card.left - stage.left > side - 1
  if (card && side - gap >= least / 4 && card.tall > stage.bottom - stage.top)
    return { centre: left ? side / 2 : stage.right - stage.left - side / 2, width: side - gap, bottom: gap, side }
  // Every control counts, a second row high in a short box too (step 10c: the spec kept this rule but for this).
  const from = Math.max(stage.left, ...things.map((one) => (one.right <= middle ? one.right : 0))) + gap
  const to = Math.min(stage.right, ...things.map((one) => (one.left >= middle ? one.left : stage.right))) - gap
  if (things.every((one) => one.right <= middle || one.left >= middle) && to - from >= least)
    return { centre: (from + to) / 2 - stage.left, width: Math.min(wanted, to - from), bottom: gap }
  const under = things.filter((one) => Math.abs(one.left + one.right - 2 * middle) < wanted + one.right - one.left)
  const bottom = Math.max(gap, ...under.map((one) => stage.bottom - one.top + gap))
  const room = widest(stage, things)
  // In a narrow column, growing both margins with Bigger text can wrap a line into the HUD.
  // Keep the normal 12 px side margins and let the letters use the remaining width.
  const columnWidth = room.to - room.from - 2 * Math.min(gap, 12)
  if (bottom + high + gap > stage.bottom - stage.top && columnWidth >= least / 4)
    return {
      centre: (room.from + room.to) / 2 - stage.left,
      width: columnWidth,
      bottom: gap,
      side: room.to - room.from,
    }
  return { centre: middle - stage.left, width: wanted, bottom }
}

/** The widest stretch of `stage`, left to right, that no control is over. */
function widest(stage: Box, things: Box[]): { from: number; to: number } {
  let [best, at] = [{ from: stage.left, to: stage.left }, stage.left]
  for (const one of [...things].toSorted((a, b) => a.left - b.left).concat({ ...stage, left: stage.right })) {
    if (one.left - at > best.to - best.from) best = { from: at, to: one.left }
    at = Math.max(at, one.right)
  }
  return best
}
