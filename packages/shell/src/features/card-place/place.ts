/** A box on the page, as `getBoundingClientRect` gives it. */
export type Area = { left: number; top: number; right: number; bottom: number; width: number; height: number }

/**
 * Where the mistake card sits in the game's box, in pixels from the box: between the controls on the left and those on
 * the right (`gap`), lifted over the controls under it (`lift`), or from `top` when that hides less of the picture.
 */
export type Place = { gap?: { left: number; width: number }; lift: number; top?: number }

/** The card's distance from the box's edges and from the controls. */
const margin = 8

/** How many pixels of the picture's height a card from `top` to `bottom` covers. */
const covers = (picture: Area, top: number, bottom: number): number =>
  Math.max(0, Math.min(bottom, picture.bottom) - Math.max(top, picture.top))

/**
 * Places a card of `height` in `box` so it covers no touch pad and no HUD chip. With pads both sides of the middle and
 * 300 px between them (a sideways phone) it sits there, low. Otherwise it rises above the pads; where that lands it on
 * the picture (an upright phone, whose pads sit under it), the band above the picture, under the HUD, is used instead
 * when it hides less of the game.
 */
export function placeCard(box: Area, pads: Area[], hud: Area[], picture: Area | undefined, height: number): Place {
  const inBox = pads.filter((pad) => pad.width > 0 && pad.top < box.bottom && pad.bottom > box.top)
  const middle = box.left + box.width / 2
  const from = Math.max(box.left, ...inBox.filter((pad) => pad.right <= middle).map((pad) => pad.right))
  const to = Math.min(box.right, ...inBox.filter((pad) => pad.left >= middle).map((pad) => pad.left))
  const between =
    inBox.length > 0 && inBox.every((pad) => pad.right <= middle || pad.left >= middle) && to - from >= 300
  if (between) return { gap: { left: from - box.left + margin, width: to - from - 2 * margin }, lift: 0 }
  if (inBox.length === 0) return { lift: 0 }
  const lift = Math.max(0, box.bottom - Math.min(...inBox.map((pad) => pad.top)))
  if (!picture) return { lift }
  const liftedBottom = box.bottom - margin - lift
  const hudBottom = Math.max(
    box.top,
    ...hud.filter((chip) => chip.width > 0 && chip.bottom <= picture.top + 1).map((chip) => chip.bottom),
  )
  const above = Math.max(hudBottom + margin, picture.top - margin - height)
  const better = covers(picture, above, above + height) < covers(picture, liftedBottom - height, liftedBottom)
  return better ? { lift, top: above - box.top } : { lift }
}
