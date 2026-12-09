type Box = { left: number; top: number; right: number; bottom: number }
type Size = Record<'wanted' | 'least' | 'gap', number>

/**
 * Where the pop-ups sit on `stage`, at its bottom middle `gap` from the edge, clear of the controls in its lower half:
 * between those each side if that leaves `least`, else `wanted` wide and above them. Boxes are as the page measures. A
 * screen's `card` says how `tall` it and the pop-ups under it would be.
 */
export function popupsPlace(stage: Box, things: Box[], { wanted, least, gap }: Size, card?: Box & { tall: number }) {
  const middle = (stage.left + stage.right) / 2
  // A screen that cannot fit with the pop-ups under it keeps its buttons whole: they go to its wider side, if 4em wide.
  const side = card ? Math.max(card.left - stage.left, stage.right - card.right) : 0
  const left = card && card.left - stage.left > side - 1
  if (card && side - 2 * gap >= least / 4 && card.tall > stage.bottom - stage.top)
    return { centre: left ? side / 2 : stage.right - stage.left - side / 2, width: side - 2 * gap, bottom: gap, side }
  const low = things.filter((one) => one.bottom > (stage.top + stage.bottom) / 2)
  const from = Math.max(stage.left, ...low.map((one) => (one.right <= middle ? one.right : 0))) + gap
  const to = Math.min(stage.right, ...low.map((one) => (one.left >= middle ? one.left : stage.right))) - gap
  if (low.every((one) => one.right <= middle || one.left >= middle) && to - from >= least)
    return { centre: (from + to) / 2 - stage.left, width: Math.min(wanted, to - from), bottom: gap }
  const under = low.filter((one) => Math.abs(one.left + one.right - 2 * middle) < wanted + one.right - one.left)
  const bottom = Math.max(gap, ...under.map((one) => stage.bottom - one.top + gap))
  return { centre: middle - stage.left, width: wanted, bottom }
}
