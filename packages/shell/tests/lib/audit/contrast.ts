import type { Page } from '@playwright/test'

export async function contrast(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => true))
  // Preserve currentColor on frames and backgrounds while removing the glyphs from the sample.
  const background = await page.screenshot({
    animations: 'disabled',
    style:
      '* { -webkit-text-fill-color: transparent !important; text-shadow: none !important; } svg text { fill: transparent !important }',
  })
  return page.evaluate(async (source) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + source
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    context.drawImage(image, 0, 0)
    const pixels = context.getImageData(0, 0, image.width, image.height).data
    const scale = image.width / innerWidth

    // oxlint-disable-next-line unicorn/consistent-function-scoping -- evaluated inside the page
    function linear(channel: number) {
      const value = channel / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    }
    function luminance(red: number, green: number, blue: number) {
      return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
    }

    const runs: { text: string; ratio: number }[] = []
    const range = document.createRange()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement
      const text = node.textContent?.trim()
      if (!text || !parent || !parent.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
      let left = 0,
        right = innerWidth,
        top = 0,
        bottom = innerHeight,
        opacity = 1,
        fixed = false
      for (let element: Element | null = parent; element; element = element.parentElement) {
        const style = getComputedStyle(element)
        const box = element.getBoundingClientRect()
        opacity *= Number(style.opacity)
        // The fixed game fills the viewport even when its overflow-hidden page has no in-flow height.
        if (fixed && (element === document.body || element === document.documentElement)) continue
        fixed ||= style.position === 'fixed'
        if (style.overflowX !== 'visible') {
          left = Math.max(left, box.left)
          right = Math.min(right, box.right)
        }
        if (style.overflowY !== 'visible') {
          top = Math.max(top, box.top)
          bottom = Math.min(bottom, box.bottom)
        }
      }
      const style = getComputedStyle(parent)
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = parent instanceof SVGElement ? style.fill : style.webkitTextFillColor || style.color
      context.fillRect(0, 0, 1, 1)
      const ink = context.getImageData(0, 0, 1, 1).data
      const alpha = (opacity * ink[3]!) / 255
      range.selectNodeContents(node)
      let ratio = Infinity
      for (const rect of range.getClientRects()) {
        const start = Math.ceil(Math.max(left, rect.left) * scale)
        const end = Math.floor(Math.min(right, rect.right) * scale)
        const limit = Math.floor(Math.min(bottom, rect.bottom) * scale)
        for (let y = Math.ceil(Math.max(top, rect.top) * scale); y < limit; y++) {
          for (let x = start; x < end; x++) {
            const offset = 4 * (y * image.width + x)
            const red = pixels[offset]!,
              green = pixels[offset + 1]!,
              blue = pixels[offset + 2]!
            const back = luminance(red, green, blue)
            const front = luminance(
              ink[0]! * alpha + red * (1 - alpha),
              ink[1]! * alpha + green * (1 - alpha),
              ink[2]! * alpha + blue * (1 - alpha),
            )
            ratio = Math.min(ratio, (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05))
          }
        }
      }
      if (Number.isFinite(ratio)) runs.push({ text, ratio })
    }
    return { runs, lowContrast: runs.filter((run) => run.ratio < 4.5) }
  }, background.toString('base64'))
}
