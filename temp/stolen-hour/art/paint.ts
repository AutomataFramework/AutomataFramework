// A small canvas to draw shapes on before they are written as a picture.
import { type Paint, blend, clear, colour, noise, picture, speck } from './canvas.ts'

/** A colour, or a way to find one for each pixel. */
type Ink = string | Paint | ((x: number, y: number) => Paint)
const inkAt = (ink: Ink) => {
  if (typeof ink === 'function') return ink
  const flat = typeof ink === 'string' ? colour(ink) : ink
  return () => flat
}

export class Canvas {
  readonly pixels: Paint[]
  readonly width: number
  readonly height: number
  constructor(width: number, height: number, ink: Ink = clear) {
    this.width = width
    this.height = height
    const paint = inkAt(ink)
    this.pixels = Array.from({ length: width * height }, (_, at) => paint(at % width, Math.floor(at / width)))
  }
  at(x: number, y: number): Paint {
    return x < 0 || y < 0 || x >= this.width || y >= this.height ? clear : this.pixels[y * this.width + x]!
  }
  dot(x: number, y: number, paint: Paint) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    const under = this.at(x, y)
    this.pixels[y * this.width + x] =
      paint[3] >= 1 || under[3] === 0 ? paint : ([...blend(under, paint, paint[3]).slice(0, 3), 1] as unknown as Paint)
  }
  /** Paints each pixel in a box that `inside` accepts. */
  box(
    box: readonly [number, number, number, number],
    ink: Ink,
    inside: (x: number, y: number) => boolean = () => true,
  ) {
    const paint = inkAt(ink)
    const [left, top, width, height] = box.map(Math.round) as [number, number, number, number]
    for (let y = top; y < top + height; y += 1)
      for (let x = left; x < left + width; x += 1) if (inside(x, y)) this.dot(x, y, paint(x, y))
    return this
  }
  disc(x: number, y: number, across: number, down: number, ink: Ink) {
    return this.box([x - across, y - down, across * 2 + 1, down * 2 + 1], ink, (px, py) => {
      return ((px - x) / across) ** 2 + ((py - y) / down) ** 2 <= 1
    })
  }
  /** Draws a dark edge round everything painted so far. */
  outline(hex: string) {
    const edge = colour(hex)
    const before = [...this.pixels]
    const solid = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < this.width && y < this.height && before[y * this.width + x]![3] > 0.5
    for (let y = 0; y < this.height; y += 1)
      for (let x = 0; x < this.width; x += 1)
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)))
          this.pixels[y * this.width + x] = edge
    return this
  }
  stamp(other: Canvas, left: number, top: number) {
    for (let y = 0; y < other.height; y += 1)
      for (let x = 0; x < other.width; x += 1) {
        const paint = other.at(x, y)
        if (paint[3] > 0) this.dot(left + x, top + y, paint)
      }
    return this
  }
  png = () => picture(this.width, this.height, (x, y) => this.at(x, y))
}

/** A few flat shades of one colour, picked by smooth noise so that the picture stays pixel art. */
export function mottled(shades: readonly string[], size: number, seed: number) {
  const paints = shades.map((hex) => colour(hex))
  return (x: number, y: number) => {
    const value = noise(x / size, y / size, seed) * 0.8 + speck(x, y, seed) * 0.2
    return paints[Math.min(paints.length - 1, Math.floor(value * paints.length))]!
  }
}
