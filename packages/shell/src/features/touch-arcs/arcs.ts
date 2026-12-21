// The touch buttons' arc round a big main button (the arc mockup, owner 2026-12-16 19:28 UTC) and how it grows at the
// bigger sizes (the bigger-size mockup): one drawn layout per box shape and size level, never one scaled as a whole.

/** A box held upright, one held sideways, and a sideways box 260 px tall or less (an example's frame on a phone). */
export type BoxShape = 'upright' | 'sideways' | 'short'
export const shortBoxHeight = 260
/**
 * The arc, in px from the safe box's bottom right corner: the main button's middle, the inner and outer rings' radii,
 * and the inner ring's first and last angle, in degrees up from straight left.
 */
type Arc = { main: number; inner: number; outer: number; from: number; to: number }
/** One size level: the stick's across, up and size; the main button's size and the others'; the arc. */
export type ArcLevel = { stick: readonly [number, number, number]; main: number; others: number; arc: Arc }

const first: ArcLevel = {
  stick: [76, 76, 1],
  main: 1,
  others: 0.75,
  arc: { main: 62, inner: 92, outer: 152, from: 0, to: 90 },
}
// An example's short frame keeps its first size: a bigger arc would reach Pause or the top edge.
const short: ArcLevel = {
  stick: [66, 64, 0.75],
  main: 1,
  others: 0.75,
  arc: { main: 80, inner: 100, outer: 156, from: -25, to: 55 },
}
// The larger upright layouts share staggered columns so the left half stays clear.
const upright: ArcLevel = {
  stick: [68, 68, 1],
  main: 1.25,
  others: 1,
  arc: { main: 70, inner: 122, outer: 194, from: 5, to: 90 },
}

/** Each box shape's layouts: the first size, one bigger, and the biggest (Help with buttons). */
export const arcLevels: Record<BoxShape, readonly ArcLevel[]> = {
  sideways: [
    first,
    { stick: [89, 89, 1.25], main: 1.25, others: 1, arc: { main: 70, inner: 118, outer: 193, from: 0, to: 90 } },
    { stick: [102, 102, 1.5], main: 1.5, others: 1.25, arc: { main: 70, inner: 142, outer: 225, from: 0, to: 90 } },
  ],
  upright: [first, upright, { ...upright, main: 1.5 }],
  short: [short, short, short],
}

/** The main button's place, then three on the inner ring, then two on the outer ring in the gaps between them. */
export function onArc({ main, inner, outer, from, to }: Arc): [number, number][] {
  const step = (to - from) / 2
  const rings: [number, number][] = [
    [inner, from],
    [inner, from + step],
    [inner, to],
    [outer, from + step / 2],
    [outer, to - step / 2],
  ]
  const at = ([radius, degrees]: [number, number]): [number, number] => {
    const angle = (degrees * Math.PI) / 180
    return [Math.round(main + radius * Math.cos(angle)), Math.round(main + radius * Math.sin(angle))]
  }
  return [[main, main], ...rings.map(at)]
}
export const uprightButtons: [number, number][] = [
  [56, 56],
  [136, 48],
  [136, 120],
  [52, 140],
  [136, 192],
  [52, 212],
]
export const largeUprightButtons: [number, number][] = [
  [68, 68],
  [132, 158],
  [48, 190],
  [132, 250],
  [48, 282],
  [132, 342],
]
export const shortButtons: [number, number][] = [
  [52, 56],
  [130, 38],
  [186, 81],
  [140, 141],
  [255, 38],
  [255, 110],
]
