import type { NineSlice } from '../formats/screen-schemas.ts'

export type Skin = { slice: NineSlice; assetUrl(id: string): string | undefined }
export const backgrounds = /* @__PURE__ */ new WeakMap<Element, NineSlice>()

export function drawSkin(node: HTMLElement, { slice, assetUrl }: Skin) {
  const url = assetUrl(slice.picture)
  if (!url) return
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
    // Give fractional displays an isolated raster with integer slice boundaries.
    const ratio = devicePixelRatio % 1 ? devicePixelRatio : 1
    style.width = style.height = ratio * 100 + '%'
    style.transform = ratio === 1 ? '' : 'scale(' + 1 / ratio + ') translateZ(0)'
    style.borderImageWidth = edges.map((edge) => Math.round(edge * scale * ratio) + 'px').join(' ')
  }
  style.borderImageSlice = edges.join(' ') + ' fill'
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
  draw()
  return {
    destroy() {
      image.removeEventListener('load', draw)
      watcher.disconnect()
      frame.remove()
    },
  }
}
