import type { NineSlice } from '../formats/screen-schemas.ts'

export type Skin = { slice: NineSlice; assetUrl(id: string): string | undefined }
export const backgrounds = new WeakMap<Element, { image: HTMLImageElement; slice: NineSlice; scale: number }>()

export function drawSkin(node: HTMLElement, { slice, assetUrl }: Skin) {
  const { top, right, bottom, left } = slice.edges
  const edges = [top, right, bottom, left]
  const frame = document.createElement('span')
  frame.className = 'shape'
  frame.dataset.skin = slice.picture
  frame.ariaHidden = 'true'
  const style = frame.style
  const image = new Image()
  image.src = assetUrl(slice.picture)!
  const background = { image, slice, scale: 1 }
  backgrounds.set(node, background)
  const draw = () => {
    if (!image.naturalWidth) return
    const fit = Math.min(node.offsetWidth / image.naturalWidth, node.offsetHeight / image.naturalHeight)
    background.scale = slice.scale ?? Math.max(1, Math.floor(fit))
    style.borderImageWidth = edges.map((edge) => edge * background.scale + 'px').join(' ')
  }
  style.borderImageSlice = edges.join(' ') + ' fill'
  style.borderImageRepeat = slice.fill ?? 'stretch'
  style.setProperty('--face', 'url(' + JSON.stringify(image.src) + ')')
  for (const [state, id] of Object.entries(slice.states ?? {})) {
    if (!id) continue
    // Keep the base face under the label until its replacement can paint.
    const face = new Image()
    face.addEventListener(
      'load',
      () => style.setProperty('--' + state + '-face', 'url(' + JSON.stringify(face.src) + ')'),
      { once: true },
    )
    face.src = assetUrl(id)!
  }
  node.prepend(frame)
  image.addEventListener('load', draw)
  const watcher = new ResizeObserver(draw)
  watcher.observe(node, { box: 'border-box' })
  draw()
  return {
    destroy() {
      image.removeEventListener('load', draw)
      backgrounds.delete(node)
      watcher.disconnect()
      frame.remove()
    },
  }
}
