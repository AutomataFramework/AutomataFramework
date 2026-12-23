export function watchFrame(canvas: HTMLCanvasElement, stop: () => void) {
  const box = canvas.parentElement
  const layer = box?.querySelector('.layer')
  const document = canvas.ownerDocument
  const width = box?.clientWidth
  const height = box?.clientHeight
  const resize =
    box &&
    new ResizeObserver(() => {
      if (box.clientWidth !== width || box.clientHeight !== height) stop()
    })
  if (box) resize?.observe(box)
  const changes = layer && new MutationObserver(() => {})
  if (layer) changes?.observe(layer, { attributes: true, characterData: true, childList: true, subtree: true })
  const visible = async () => {
    while (document.hidden) {
      // oxlint-disable-next-line no-await-in-loop -- a hidden tab cannot lay out the next frame
      await new Promise<void>((resolve) =>
        document.addEventListener('visibilitychange', () => resolve(), { once: true }),
      )
    }
  }
  return {
    visible,
    async ready() {
      const changed = changes
        ?.takeRecords()
        .some(({ target }) => !(target instanceof Element ? target : target.parentElement)?.closest('[data-film]'))
      if (changed) await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))
      await visible()
    },
    destroy() {
      resize?.disconnect()
      changes?.disconnect()
    },
  }
}
