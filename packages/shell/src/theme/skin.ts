import type { NineSlice } from '../formats/screen-schemas.ts'
import { stopMove } from './moves.ts'

export type Skin = { slice: NineSlice; assetUrl(id: string): string | undefined }
export const backgrounds = /* @__PURE__ */ new WeakMap<Element, NineSlice>()

export function drawSkin(node: HTMLElement, { slice, assetUrl }: Skin) {
  const url = assetUrl(slice.picture)
  if (!url) return
  if (node.matches('button.item')) {
    stopMove(node)
    node.style.transform = ''
  }
  const { top, right, bottom, left } = slice.edges
  const edges = [top, right, bottom, left]
  const frame = document.createElement('span')
  frame.className = 'shape'
  frame.dataset.skin = slice.picture
  frame.ariaHidden = 'true'
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) backgrounds.set(frame, slice)
  const style = frame.style
  const image = new Image()
  let scale = slice.scale ?? 1
  const draw = () => {
    if (!slice.scale && image.naturalWidth) {
      const fit = Math.min(node.offsetWidth / image.naturalWidth, node.offsetHeight / image.naturalHeight)
      scale = Math.max(1, Math.floor(fit))
    }
    // Chromium needs whole CSS pixels in its own layer. WebKit snaps unscaled slices to device pixels.
    const density = devicePixelRatio
    const raster = density % 1 && !CSS.supports('border-image-source: -webkit-named-image(button)') ? density : 1
    style.setProperty('--raster', String(raster))
    style.setProperty('--skin-transform', raster === 1 ? 'none' : 'scale(' + 1 / raster + ') translateZ(0)')
    style.borderImageWidth = edges
      .map((edge) => (Math.round(edge * scale * density) * raster) / density + 'px')
      .join(' ')
  }
  style.setProperty('--slices', edges.join(' '))
  style.borderImageRepeat = slice.fill ?? 'stretch'
  const picture = (name: string, face: HTMLImageElement) =>
    style.setProperty(name, 'url(' + JSON.stringify(face.src) + ')')
  image.addEventListener('load', draw, { once: true })
  image.src = url
  picture('--face', image)
  for (const [state, id] of Object.entries(slice.states ?? {})) {
    const stateUrl = id && assetUrl(id)
    if (!stateUrl) continue
    const face = new Image()
    face.addEventListener('load', () => picture('--' + state + '-face', face), { once: true })
    face.src = stateUrl
  }
  node.prepend(frame)
  const watcher = new ResizeObserver(draw)
  watcher.observe(node, { box: 'border-box' })
  let resolution: MediaQueryList
  const monitor = () => {
    resolution = window.matchMedia('(resolution: ' + devicePixelRatio + 'dppx)')
    resolution.addEventListener('change', monitor, { once: true })
    draw()
  }
  monitor()
  return {
    destroy() {
      image.removeEventListener('load', draw)
      resolution.removeEventListener('change', monitor)
      watcher.disconnect()
      frame.remove()
    },
  }
}
