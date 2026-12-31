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
  let over16 = 0,
    over64 = 0
  for (let offset = 0; offset < actual.data.length; offset += 4) {
    let delta = 0
    for (let i = offset; i < offset + 3; i++) delta = Math.max(delta, Math.abs(actual.data[i]! - expected.data[i]!))
    if (delta > 16) over16++
    if (delta > 64) over64++
  }
  const parts = [
    ...document.querySelectorAll(
      '[data-part=stats],.chip.bar > .bar,.temporary.warn > .bar,.words-chip,.chip.count,.signpost,.caption,.hit-edge',
    ),
  ].map((node) => {
    const box = node.getBoundingClientRect()
    const name = node.getAttribute('data-part') ?? node.closest('.chip')?.className ?? node.className
    // Compare the two edges of each centre scan using the strongest nearby colour change.
    const edges = (image: ImageData) =>
      [box.left, box.right, box.top, box.bottom].map((edge, index) => {
        const vertical = index >= 2
        const centre = Math.floor(vertical ? box.x + box.width * 0.5 : box.y + box.height * 0.5)
        const position = Math.round(edge) + (node.matches('.hit-edge') ? (index % 2 ? -9 : 9) : 0)
        let best = 0,
          at = 0
        for (let place = position - 4; place <= position + 4; place++) {
          const start = 4 * (vertical ? place * image.width + centre : centre * image.width + place)
          const step = vertical ? 4 * image.width : 4
          let score = 0
          for (let colour = start; colour < start + 3; colour++)
            score += Math.abs(image.data[colour]! - image.data[colour - step]!)
          if (score > best) {
            best = score
            at = place
          }
        }
        if (best < 20) throw new Error('Missing edge ' + name + ' ' + index)
        return at
      })
    const reference = edges(expected)
    return {
      name,
      delta: Math.max(...edges(actual).map((at, index) => Math.abs(at - reference[index]!))),
    }
  })
  // A missing flag or timer can be too small to trip the full-frame threshold.
  function difference(selector: string) {
    const box = document.querySelector(selector)!.getBoundingClientRect()
    let changed = 0
    for (let y = Math.floor(box.top); y < box.bottom; y++)
      for (let x = Math.floor(box.left); x < box.right; x++) {
        const offset = 4 * (y * actual.width + x)
        if (Math.abs(actual.data[offset]! - expected.data[offset]!) > 64) changed++
      }
    return changed / (box.width * box.height)
  }
  const pixels = actual.width * actual.height
  return {
    flagDifference: difference('.words-chip .picture'),
    timerDifference: difference('[data-part=stat] .chip.text'),
    fraction: over16 / pixels,
    strong: over64 / pixels,
    parts,
  }
}
