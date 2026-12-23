/* oxlint-disable unicorn/no-array-fill-with-reference-type -- CanvasRenderingContext2D.fill takes a Path2D. */
type Pen = CanvasRenderingContext2D
const pixels = Number.parseFloat

// Use the actual SVG viewport transform, including viewBox fitting and nested offsets.
function vector(pen: Pen, node: SVGGraphicsElement, style: CSSStyleDeclaration) {
  const matrix = node.getScreenCTM()
  if (!matrix || node.classList.contains('ring')) return
  const density = pen.getTransform().a
  const snap = (value: number) => Math.round(value * density) / density
  pen.transform(matrix.a, matrix.b, matrix.c, matrix.d, snap(matrix.e), snap(matrix.f))
  const path = new Path2D(node.getAttribute('d') ?? '')
  if (node instanceof SVGRectElement)
    path.roundRect(
      node.x.baseVal.value,
      node.y.baseVal.value,
      node.width.baseVal.value,
      node.height.baseVal.value,
      node.rx.baseVal.value,
    )
  if (node instanceof SVGCircleElement)
    path.arc(node.cx.baseVal.value, node.cy.baseVal.value, node.r.baseVal.value, 0, Math.PI * 2)
  if (node instanceof SVGLineElement) {
    path.moveTo(node.x1.baseVal.value, node.y1.baseVal.value)
    path.lineTo(node.x2.baseVal.value, node.y2.baseVal.value)
  }
  if (style.fill !== 'none') {
    pen.fillStyle = style.fill
    pen.fill(path)
  }
  if (style.stroke !== 'none') {
    pen.lineWidth = pixels(style.strokeWidth)
    pen.strokeStyle = style.stroke
    pen.lineCap = style.strokeLinecap as CanvasLineCap
    pen.lineJoin = style.strokeLinejoin as CanvasLineJoin
    pen.stroke(path)
  }
}

// Group measured word ranges on each line. Keep kerning within a line.
function words(pen: Pen, text: Text, style: CSSStyleDeclaration) {
  const range = document.createRange()
  pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  pen.fillStyle = style.color
  const metrics = pen.measureText('Mg')
  const lines = new Map<number, { x: number; baseline: number; start: number; end: number }>()
  function append(rect: DOMRect, start: number, end: number) {
    if (!rect.width) return
    const previous = lines.get(rect.top)
    if (previous) previous.end = end
    else
      lines.set(rect.top, {
        x: rect.left,
        baseline: rect.top + (rect.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2,
        start,
        end,
      })
  }
  for (const match of text.data.matchAll(/\S+/gu)) {
    let start = match.index
    const end = start + match[0].length
    range.setStart(text, start)
    range.setEnd(text, end)
    if (range.getClientRects().length <= 1) append(range.getBoundingClientRect(), start, end)
    else
      for (const character of match[0]) {
        range.setStart(text, start)
        range.setEnd(text, start + character.length)
        append(range.getBoundingClientRect(), start, start + character.length)
        start += character.length
      }
  }
  for (const line of lines.values())
    pen.fillText(text.data.slice(line.start, line.end), line.x, Math.round(line.baseline))
}

function ring(pen: Pen, rect: DOMRect, inset: number, thickness: number, color: string, radius = 0) {
  const path = new Path2D()
  for (const gap of [inset, inset + thickness])
    path.roundRect(rect.x + gap, rect.y + gap, rect.width - gap * 2, rect.height - gap * 2, Math.max(0, radius - gap))
  pen.fillStyle = color
  pen.fill(path, 'evenodd')
}

function box(pen: Pen, node: Element, style: CSSStyleDeclaration) {
  const bounds = node.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  if (effects.has(node)) return effect(pen, node, bounds, style)
  const { round } = Math
  const left = round(bounds.left)
  const top = round(bounds.top)
  const rect = new DOMRect(left, top, round(bounds.right) - left, round(bounds.bottom) - top)
  const { x, y, width, height } = rect
  const radius = pixels(style.borderTopLeftRadius) || 0
  const path = new Path2D()
  path.roundRect(x, y, width, height, radius)
  const shadow = style.boxShadow
  const [dx = 0, dy = 0, blur = 0, spread = 0] = shadow.match(/[-.\d]+px/g)?.map(pixels) ?? []
  const color = shadow.match(/rgba?\([^)]+\)/)?.[0]
  if (color && !blur && !shadow.includes('inset')) {
    pen.fillStyle = color
    pen.fillRect(x + dx - spread, y + dy - spread, width + spread * 2, height + spread * 2)
  }
  pen.fillStyle = style.backgroundColor
  pen.fill(path)
  const border = pixels(style.borderTopWidth)
  if (border) ring(pen, rect, 0, border, style.borderTopColor, radius)
  if (color && !blur && shadow.includes('inset')) ring(pen, rect, border, spread, color, radius)
  if (style.backgroundImage.startsWith('repeating-linear-gradient')) {
    // At 135 degrees projection on the gradient axis is (x + y) / sqrt(2).
    const colors = style.backgroundImage.match(/rgba?\([^)]+\)/g)
    if (!colors?.length) return
    const amber = colors[0]
    const page = colors.at(-1)
    const periods = Math.ceil((width + height) / Math.SQRT2 / 6)
    const extent = (periods * 6) / Math.SQRT2
    const gradient = pen.createLinearGradient(x, y, x + extent, y + extent)
    for (let index = 0; index < periods; index++) {
      const stop = (index + 4 / 6) / periods
      gradient.addColorStop(index / periods, amber!)
      gradient.addColorStop(stop, amber!)
      gradient.addColorStop(stop, page!)
      gradient.addColorStop((index + 1) / periods, page!)
    }
    pen.fillStyle = gradient
    pen.fill(path)
  }
  if (style.overflow === 'hidden') pen.clip(path)
}

const effects = new WeakSet<Element>()
export function filmed(node: HTMLElement) {
  effects.add(node)
}
function effect(pen: Pen, node: Element, rect: DOMRect, style: CSSStyleDeclaration) {
  if (node.matches('.hit-flash')) {
    const width = pixels(style.borderTopWidth)
    const { left, top, right, bottom } = rect
    const sides = [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor]
    const corners = [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
    ]
    const path = new Path2D()
    path.rect(left, top, rect.width, rect.height)
    path.rect(left + width, top + width, rect.width - 2 * width, rect.height - 2 * width)
    pen.clip(path, 'evenodd')
    sides.forEach((color, index) => {
      const [x, y] = corners[index]!
      const [endX, endY] = corners[(index + 1) % 4]!
      pen.fillStyle = color
      pen.beginPath()
      pen.moveTo(x!, y!)
      pen.lineTo(endX!, endY!)
      pen.lineTo(left + rect.width / 2, top + rect.height / 2)
      pen.fill()
    })
    return
  }
  pen.translate(rect.left + rect.width / 2, rect.top + rect.height * 0.55)
  pen.scale(rect.width * 0.5 * Math.SQRT2, rect.height * 0.55 * Math.SQRT2)
  const shade = pen.createRadialGradient(0, 0, 0.38, 0, 0, 1.18)
  shade.addColorStop(0, 'rgba(0,0,0,.38)')
  shade.addColorStop(1, `color-mix(in srgb, ${style.getPropertyValue('--bad')} 62%, #000)`)
  pen.fillStyle = shade
  pen.fillRect(-1, -1, 2, 2)
}
export function paintLayer(root: Element, output: Pen, frame: DOMRect, density: number, video: boolean) {
  output.save()
  output.setTransform(density, 0, 0, density, -frame.left * density, -frame.top * density)
  let layer: Pen | undefined
  function visit(node: Element, target: Pen) {
    if (node.matches('.sr-only,[data-film="out"]') || (video && node.matches('[data-film="still"]'))) return
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return
    // CSS applies opacity once to the finished chip, including overlapping text, fill and border.
    const group = target !== layer && style.opacity !== '1' && node.matches('.hud .chip')
    const pen = group ? (layer ??= document.createElement('canvas').getContext('2d')!) : target
    target.save()
    target.globalAlpha *= Number(style.opacity)
    if (group) {
      pen.canvas.width = target.canvas.width
      pen.canvas.height = target.canvas.height
      pen.imageSmoothingEnabled = target.imageSmoothingEnabled
      pen.setTransform(target.getTransform())
    }
    if (node instanceof SVGGeometryElement) vector(pen, node, style)
    else {
      if (node instanceof HTMLElement) box(pen, node, style)
      if (node instanceof HTMLCanvasElement) {
        const rect = node.getBoundingClientRect()
        pen.drawImage(node, rect.left, rect.top, rect.width, rect.height)
      }
      for (const child of node.childNodes) {
        if (child instanceof Text && child.data.trim()) words(pen, child, style)
        else if (child instanceof Element) visit(child, pen)
      }
    }
    if (group) {
      target.resetTransform()
      target.drawImage(pen.canvas, 0, 0)
    }
    target.restore()
  }
  const children = [...root.children].flatMap((node) =>
    getComputedStyle(node).display === 'contents' ? Array.from(node.children) : [node],
  )
  const debug = root.closest('[data-automata=box]')?.querySelector('.automata-debug')
  if (debug) children.push(debug)
  for (const child of children.toSorted((left, right) => order(left) - order(right))) visit(child, output)
  output.restore()
}

const order = (node: Element) => (node.querySelector('.signpost') ? -1 : Number(getComputedStyle(node).zIndex) || 0)
