import { clamp, length2D, lerp } from '@automataframework/core'

type Pen = CanvasRenderingContext2D
const pixels = Number.parseFloat

// CSS lists also contain commas inside colours and gradients.
function layers(value: string) {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < value.length; index++) {
    if (value[index] === '(') depth++
    if (value[index] === ')') depth--
    if (value[index] === ',' && !depth) {
      parts.push(value.slice(start, index).trim())
      start = index + 1
    }
  }
  parts.push(value.slice(start).trim())
  return parts
}

function axis(direction: string, rect: DOMRect) {
  if (direction.startsWith('to ')) {
    const x = direction.includes('right') ? rect.height : direction.includes('left') ? -rect.height : 0
    const y = direction.includes('bottom') ? rect.width : direction.includes('top') ? -rect.width : 0
    const length = length2D({ x, y })
    return { x: x / length, y: y / length }
  }
  const radians = (pixels(direction) * Math.PI) / 180
  return { x: Math.sin(radians), y: -Math.cos(radians) }
}

function position(value: string, length: number) {
  // Computed stops can retain a mixed length, e.g. calc(100% - 16px).
  const terms = value.replaceAll(' ', '').match(/[-+\d.]+(?:px|%)/g) ?? []
  return terms.reduce((sum, term) => sum + pixels(term) / (term.endsWith('%') ? 100 : length), 0)
}

function gradient(pen: Pen, rect: DOMRect, image: string) {
  const parts = layers(image.slice('linear-gradient('.length, -1))
  const direction = /^(to |[-.\d]+deg)/.test(parts[0]!) ? parts.shift()! : '180deg'
  const { x, y } = axis(direction, rect)
  const length = Math.abs(rect.width * x) + Math.abs(rect.height * y)
  if (!length) return
  const startX = rect.x + (rect.width - x * length) / 2
  const startY = rect.y + (rect.height - y * length) / 2
  const paint = pen.createLinearGradient(startX, startY, startX + x * length, startY + y * length)
  const stops = parts.flatMap<{ color: string; at?: number }>((part) => {
    const color = part.match(/^(?:rgba?|color)\([^)]+\)/)?.[0]
    if (!color) return []
    const positions = part.slice(color.length).match(/calc\([^)]+\)|[-.\d]+(?:px|%)/g)
    return positions ? positions.map((value) => ({ color, at: position(value, length) })) : [{ color }]
  })
  if (stops.length < 2) return
  let previous = clamp(stops[0]!.at ?? 0)
  paint.addColorStop(previous, stops[0]!.color)
  let anchor = 0
  for (const [index, stop] of stops.entries()) {
    if (!index || (stop.at === undefined && index < stops.length - 1)) continue
    const next = clamp(stop.at ?? 1, previous)
    for (let current = anchor + 1; current <= index; current++) {
      const fraction = (current - anchor) / (index - anchor)
      paint.addColorStop(lerp(previous, next, fraction), stops[current]!.color)
    }
    anchor = index
    previous = next
  }
  return paint
}

export function background(pen: Pen, rect: DOMRect, path: Path2D, style: CSSStyleDeclaration, radius: number) {
  const border = pixels(style.borderTopWidth)
  const shadows = style.boxShadow === 'none' ? [] : layers(style.boxShadow).toReversed()
  function shadow(layer: string, inset: boolean) {
    if (layer.includes('inset') !== inset) return
    const [dx = 0, dy = 0, blur = 0, spread = 0] = layer.match(/[-.\d]+px/g)?.map(pixels) ?? []
    const color = layer.match(/(?:rgba?|color)\([^)]+\)/)?.[0]
    if (!color || blur || !(dx || dy || spread)) return
    const gap = inset ? border + spread : -spread
    const shape = new Path2D()
    const width = rect.width - gap * 2
    const height = rect.height - gap * 2
    if (width > 0 && height > 0)
      shape.roundRect(rect.x + dx + gap, rect.y + dy + gap, width, height, radius ? Math.max(0, radius - gap) : 0)
    pen.save()
    pen.clip(inset ? path : shape)
    shape.addPath(path)
    pen.fillStyle = color
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- Canvas fills a Path2D.
    pen.fill(shape, 'evenodd')
    pen.restore()
  }
  for (const layer of shadows) shadow(layer, false)
  pen.fillStyle = style.backgroundColor
  pen.fill(path)
  if (style.backgroundImage.startsWith('linear-gradient('))
    for (const image of layers(style.backgroundImage).toReversed()) {
      if (!image.startsWith('linear-gradient(')) continue
      const paint = gradient(pen, rect, image)
      if (paint) {
        pen.fillStyle = paint
        pen.fill(path)
      }
    }
  for (const layer of shadows) shadow(layer, true)
}
