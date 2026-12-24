export type Paint = { tint: number; alpha: number }
export const palette = () => ({
  context: Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', {
    willReadFrequently: true,
  })!,
  cache: new Map<string, Paint>(),
  warned: new Set<string>(),
})
// A game that makes its colours up as it goes (a fade, a gradient) must not fill the memory.
const cacheLimit = 1024

/** A CSS colour (a name, `#f80`, `#ff8800`, `rgba(...)`) as a number and an opacity; magenta, with one warning, when it is not one. */
export function paintOf(color: string, { context, cache, warned }: ReturnType<typeof palette>): Paint {
  const known = cache.get(color)
  if (known) return known
  let paint: Paint
  context.fillStyle = '#010203'
  context.fillStyle = color
  const first = context.fillStyle
  context.fillStyle = '#030201'
  context.fillStyle = color
  if (first === context.fillStyle) {
    context.clearRect(0, 0, 1, 1)
    context.fillRect(0, 0, 1, 1)
    const bytes = context.getImageData(0, 0, 1, 1).data
    paint = { tint: (bytes[0]! << 16) | (bytes[1]! << 8) | bytes[2]!, alpha: bytes[3]! / 255 }
  } else {
    if (!warned.has(color)) {
      warned.add(color)
      console.warn(`"${color}" is not a colour. Use a name like red, or a code like #ff8800.`)
    }
    paint = { tint: 0xff00ff, alpha: 1 }
  }
  if (cache.size >= cacheLimit) cache.clear()
  cache.set(color, paint)
  return paint
}
