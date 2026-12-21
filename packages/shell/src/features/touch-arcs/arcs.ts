/** A box held upright, one held sideways, and a sideways box 260 px tall or less (an example's frame on a phone). */
export type BoxShape = 'upright' | 'sideways' | 'short'
export const shortBoxHeight = 260
type Arc = { main: number; inner: number; outer: number }
/** One size level: the stick's across, up and size; the main button's size and the others'; the arc. */
export type ArcLevel = { stick: readonly [number, number, number]; main: number; others: number; arc: Arc }

const first: ArcLevel = {
  stick: [76, 76, 1],
  main: 1,
  others: 0.75,
  arc: { main: 62, inner: 92, outer: 152 },
}
// An example's short frame keeps its first size: a bigger arc would reach Pause or the top edge.
const short: ArcLevel = { ...first, stick: [66, 64, 0.75] }
const upright: ArcLevel = { ...first, stick: [68, 68, 1], main: 1.25, others: 1 }

/** Each box shape's layouts: the first size, one bigger, and the biggest (Help with buttons). */
export const arcLevels: Record<BoxShape, readonly ArcLevel[]> = {
  sideways: [
    first,
    { stick: [89, 89, 1.25], main: 1.25, others: 1, arc: { main: 70, inner: 118, outer: 193 } },
    { stick: [102, 102, 1.5], main: 1.5, others: 1.25, arc: { main: 70, inner: 142, outer: 225 } },
  ],
  upright: [first, upright, { ...upright, main: 1.5 }],
  short: [short, short, short],
}

/** The main button's place, then three on the inner ring, then two on the outer ring in the gaps between them. */
function onArc({ main, inner, outer }: Arc): [number, number][] {
  const at = (radius: number, degrees: number): [number, number] => {
    const angle = (degrees * Math.PI) / 180
    return [Math.round(main + radius * Math.cos(angle)), Math.round(main + radius * Math.sin(angle))]
  }
  return [[main, main], at(inner, 0), at(inner, 45), at(inner, 90), at(outer, 22.5), at(outer, 67.5)]
}
const uprightButtons: [number, number][] = [
  [56, 56],
  [136, 48],
  [136, 120],
  [52, 140],
  [136, 192],
  [52, 212],
]
const largeUprightButtons: [number, number][] = [
  [68, 68],
  [132, 158],
  [48, 190],
  [132, 250],
  [48, 282],
  [132, 342],
]
const shortButtons: [number, number][] = [
  [52, 56],
  [130, 38],
  [186, 81],
  [140, 141],
  [255, 38],
  [255, 110],
]
// Keep a left/right pair next to the primary action on wide screens and directly above it on phones.
export function buttonPlaces(shape: BoxShape, level: number, arc: Arc, paired: boolean): [number, number][] {
  if (!paired) {
    if (shape === 'upright') return level ? largeUprightButtons : uprightButtons
    return shape === 'short' ? shortButtons : onArc(arc)
  }
  if (shape === 'upright') {
    const left = 136
    const right = level ? 48 : 52
    const row = level ? 180 : 136
    return [
      level ? [68, 68] : [56, 56],
      [left, row],
      [right, row],
      [left, level ? 270 : 48],
      [right, level ? 270 : 208],
      [left, level ? 360 : 208],
    ]
  }
  if (shape === 'short')
    return [
      [52, 56],
      [200, 38],
      [130, 38],
      [116, 122],
      [186, 122],
      [256, 98],
    ]
  const gap = Math.min(arc.inner, 120)
  const x = arc.main
  return [
    [x, x],
    [x + 2 * gap, x],
    [x + gap, x],
    [x, x + gap],
    [x + gap, x + gap],
    [x + 2 * gap, x + gap],
  ]
}
