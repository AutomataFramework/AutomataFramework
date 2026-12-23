import { clamp, distance2D } from '@automataframework/core'
/** A place on the page, in page pixels from the game box's top-left corner. */
export type Spot = { x: number; y: number }
export type Size = { width: number; height: number }
export type Box = Spot & Size

/** How far a press may move and still be a tap, in pixels. */
const tapSlop = 6

/** Where a window of `size` sits when put at `at`: moved just enough to be whole inside `area`, its corner first. */
export const placeInside = (at: Spot, size: Size, area: Size): Spot => ({
  x: clamp(at.x, 0, Math.max(0, area.width - size.width)),
  y: clamp(at.y, 0, Math.max(0, area.height - size.height)),
})

/** The open window: 420 by 420, or the page where the page is smaller. */
export const openSize = (area: Size): Size => ({ width: Math.min(420, area.width), height: Math.min(420, area.height) })

/** True once a press has moved far enough from where it began to be a drag, not a tap. */
export const isDrag = (from: Spot, to: Spot): boolean => distance2D(from, to) > tapSlop

const meets = (one: Box, other: Box): boolean =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height

/** The first of `spots` where a window of `size` is whole inside `area` and meets none of `around`, else the first. */
export const firstClear = (spots: [Spot, ...Spot[]], size: Size, around: Box[], area: Size): Spot =>
  spots.find((spot) => {
    const box = { ...spot, ...size }
    const whole = box.x >= 0 && box.y >= 0 && box.x + size.width <= area.width && box.y + size.height <= area.height
    return whole && !around.some((other) => meets(box, other))
  }) ?? spots[0]
