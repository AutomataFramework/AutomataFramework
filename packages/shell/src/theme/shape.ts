import { drawSkin, type Skin } from './skin.ts'
import { shapePath } from './corner.ts'
import type { Curved } from './corner.ts'

const ns = 'http://www.w3.org/2000/svg'

export type ShapeSize = { size: number; steep: number; skin?: (name?: string) => Skin | undefined }
type Options = { corner: ShapeSize; curved?: Curved; skin?: string | undefined }

export function shape(node: HTMLElement, options: Options) {
  const paint = (value: Options): { update?(value: Options): void; destroy(): void } => {
    const skin = value.corner.skin?.(value.skin)
    return (skin && drawSkin(node, skin)) ?? drawShape(node, value)
  }
  let drawing = paint(options)
  return {
    update(next: Options) {
      if (options.skin !== next.skin || options.corner.skin !== next.corner.skin) {
        drawing.destroy()
        drawing = paint(next)
      } else drawing.update?.(next)
      options = next
    },
    destroy: () => drawing.destroy(),
  }
}

/**
 * Draws a part's shape behind its content: an SVG with two paths, the body (filled from a token by the part's own
 * classes) and the focus ring (the same shape grown 4 px and stroked 3 px in `focus`, shown only while the part has
 * focus from a keyboard). A `ResizeObserver` draws it again when the part changes size. `corner` is in `em` of the
 * part's own font size.
 */
function drawShape(node: HTMLElement, options: Options) {
  let current = options
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('class', 'shape absolute inset-0 size-full overflow-visible pointer-events-none -z-1')
  svg.setAttribute('aria-hidden', 'true')
  const body = document.createElementNS(ns, 'path')
  body.setAttribute('class', 'body')
  const ring = document.createElementNS(ns, 'path')
  ring.setAttribute('class', 'ring fill-none stroke-none in-focus-visible:stroke-focus in-focus-visible:stroke-3')
  svg.append(body, ring)
  node.prepend(svg)

  const draw = (): void => {
    const width = node.offsetWidth
    const height = node.offsetHeight
    if (width === 0 || height === 0) return
    const px = current.corner.size * Number.parseFloat(getComputedStyle(node).fontSize)
    body.setAttribute('d', shapePath(width, height, px, current.corner.steep, 0, current.curved))
    ring.setAttribute('d', shapePath(width, height, px, current.corner.steep, 4, current.curved))
  }
  const watcher = new ResizeObserver(draw)
  watcher.observe(node, { box: 'border-box' })
  draw()
  return {
    update(next: Options): void {
      current = next
      draw()
    },
    destroy(): void {
      watcher.disconnect()
      svg.remove()
    },
  }
}
