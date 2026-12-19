// Both PNGs decoded through the same browser path. Do not resize, mask, or suppress antialiasing.
export async function compare({ paint, browser }: { paint: string; browser: string }) {
  const canvas = document.createElement('canvas')
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  async function read(source: string) {
    const image = new Image()
    image.src = source
    await image.decode()
    canvas.width = image.width
    canvas.height = image.height
    pen.drawImage(image, 0, 0)
    return pen.getImageData(0, 0, image.width, image.height)
  }
  const actual = await read(paint)
  const expected = await read(browser)
  if (actual.width !== expected.width || actual.height !== expected.height) throw new Error('Different frame sizes')
  const diff = pen.createImageData(canvas.width, canvas.height)
  const counts = { pixels: canvas.width * canvas.height, exactMismatch: 0, over16: 0, over64: 0 }
  const regions = [...document.querySelectorAll('.hud .chip:not(.cross),.signpost,.caption,.temporary .bar')].map(
    (node) => ({
      name: node.className,
      box: node.getBoundingClientRect().toJSON() as DOMRect,
      pixels: 0,
      over16: 0,
    }),
  )
  for (let offset = 0; offset < diff.data.length; offset += 4) {
    let delta = 0
    for (let index = offset; index < offset + 3; index++)
      delta = Math.max(delta, Math.abs(actual.data[index]! - expected.data[index]!))
    if (delta > 0) counts.exactMismatch++
    if (delta > 16) counts.over16++
    if (delta > 64) counts.over64++
    const x = ((offset / 4) % canvas.width) / devicePixelRatio
    const y = Math.floor(offset / 4 / canvas.width) / devicePixelRatio
    for (const region of regions) {
      const box = region.box
      if (x >= box.left && x < box.right && y >= box.top && y < box.bottom) {
        region.pixels++
        if (delta > 16) region.over16++
      }
    }
    diff.data[offset] = delta > 16 ? 255 : 0
    diff.data[offset + 1] = delta > 16 ? delta : 0
    diff.data[offset + 2] = delta <= 16 ? delta * 12 : 0
    diff.data[offset + 3] = 255
  }
  pen.putImageData(diff, 0, 0)
  return { counts, regions, diff: canvas.toDataURL() }
}

export async function foreignObject() {
  const text = document.querySelector('.chip.text')!.textContent
  const block = document.createElement('div')
  block.style.cssText = 'width:160px;height:48px;background:#13579b;color:white;font:16px sans-serif'
  block.textContent = text
  const html = new XMLSerializer().serializeToString(block)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="48"><foreignObject width="160" height="48">${html}</foreignObject></svg>`
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 160
  canvas.height = 48
  const pen = canvas.getContext('2d')!
  pen.drawImage(image, 0, 0)
  function attempt(read: (source: HTMLCanvasElement) => unknown) {
    try {
      return read(canvas)
    } catch (error) {
      return String(error)
    }
  }
  return {
    svg,
    marker: attempt(() => [...pen.getImageData(150, 40, 1, 1).data]),
    png: attempt((source) => source.toDataURL().slice(0, 30)),
    blob: await new Promise((resolve) => {
      try {
        canvas.toBlob((file) => resolve(file?.size))
      } catch (error) {
        resolve(String(error))
      }
    }),
  }
}
