type Box = { left: number; right: number; top: number; bottom: number }
type Size = { width: number; height: number }
export const defaultNoticePriority = 2

export function priority(word: string) {
  return word === 'goalNew' ? 0 : word === 'achievementEarned' ? 1 : defaultNoticePriority
}

/**
 * A free rectangle can slide to a stage edge or the edge of a blocker. Keep the player's entire column clear below their head.
 * @param stage - Available stage bounds.
 * @param controls - Control rectangles to avoid.
 * @param player - Player bounds to avoid.
 * @param size - Notice dimensions.
 * @param compact - Use the compact layout.
 * @param laneOnly - Restrict placement to the notice lane.
 * @param preferTop - Try the upper area first.
 */
export function noticeRoom(
  stage: Box,
  controls: Box[],
  player: Box | undefined,
  size: Size,
  compact = false,
  laneOnly = false,
  preferTop = false,
) {
  const { width, height } = size
  const left = stage.left + 8,
    right = stage.right - width - 8,
    top = stage.top + 8,
    bottom = stage.bottom - height - 8
  const middle = (left + right) / 2
  const blockers = player ? [...controls, { ...player, bottom: stage.bottom }] : controls
  const xs = [middle, left, right, ...blockers.flatMap((box) => [box.left - width - 8, box.right + 8])]
  const ys = [top, bottom, ...blockers.flatMap((box) => [box.bottom + 8, box.top - height - 8])]
  if (player) ys.unshift((player.top + player.bottom - height) / 2)
  function fits(x: number, y: number) {
    if (x < left || x > right || y < top || y > bottom) return false
    if (player && y >= player.bottom) return false
    if (compact && (!player || y + height <= player.top)) return false
    return blockers.every(
      (box) => x + width + 8 <= box.left || x >= box.right + 8 || y + height + 8 <= box.top || y >= box.bottom + 8,
    )
  }
  const lane = player ? player.top - height - 8 : bottom
  if (!preferTop && fits(middle, lane)) return { x: middle, y: lane }
  if (laneOnly) return undefined
  for (const x of xs) if (fits(x, top)) return { x, y: top }
  for (const y of preferTop ? ys.toSorted((a, b) => a - b) : ys) for (const x of xs) if (fits(x, y)) return { x, y }
  return undefined
}

/** The ring supplies small geometry only if every name fits and the wing lengths are unchanged. */
export type RingRoom = {
  full: Box[]
  unguided: Box[]
  small?: Box[]
  draw(layout: 'full' | 'unguided' | 'small'): void
}

export function placeNotice(
  stage: Box,
  controls: Box[],
  player: Box | undefined,
  ring: RingRoom | undefined,
  canShorten: boolean,
  measure: (form: 'full' | 'wrapped' | 'compact') => Size,
) {
  const full = measure('full')
  const normal = [...controls, ...(ring?.full ?? [])]
  const first = noticeRoom(stage, normal, player, full, false, true)
  if (first) return { ...first, layout: 'full' as const }
  const wrapped = measure('wrapped')
  const layouts = ring ? (['full', 'unguided', 'small'] as const) : (['full'] as const)
  const last = ring?.small ? 'small' : ring ? 'unguided' : 'full'
  for (const layout of layouts) {
    const pieces = ring?.[layout]
    if (ring && !pieces) continue
    const around = [...controls, ...(pieces ?? [])]
    const spot = noticeRoom(stage, around, player, wrapped, false, layout !== last)
    if (spot) return { ...spot, layout }
    if (layout !== last) continue
    const wide = noticeRoom(stage, around, player, full)
    if (wide) {
      measure('full')
      return { ...wide, layout }
    }
    if (canShorten) {
      const compact = noticeRoom(stage, around, player, measure('compact'), true)
      if (compact) return { ...compact, layout }
    }
  }
  return undefined
}
