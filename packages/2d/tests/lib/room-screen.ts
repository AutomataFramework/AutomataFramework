import { expect, type Page } from '@playwright/test'

export async function fillScreen(
  page: Page,
  across: number,
  down: number,
  inspectEdges = across !== 640 && across !== 1280,
) {
  await page.setViewportSize({ width: across, height: down })
  const canvas = page.locator('canvas')
  await expect
    .poll(() =>
      canvas.evaluate(
        (element, { across: width, down: height }) => {
          const { left, top, right, bottom } = element.getBoundingClientRect()
          // Below native width the stage rounds out to whole game pixels at both edges.
          const shownHeight = width < 640 ? Math.round(bottom) - Math.round(top) : Math.round(bottom - top)
          return (
            window.innerWidth === width &&
            window.innerHeight === height &&
            left <= 0 &&
            left > -1 &&
            top <= 0 &&
            top > -1 &&
            right - width >= 0 &&
            right - width < 1 &&
            bottom - height >= 0 &&
            bottom - height < 1 &&
            Math.round(right - left) === width &&
            shownHeight === height
          )
        },
        { across, down },
      ),
    )
    .toBe(true)
  await expect(canvas).toHaveCSS('width', across + 'px')
  if (across < 640) await expect(canvas).toHaveCSS('height', new RegExp('^' + down + '(?:[.][0-9]+)?px$'))
  else await expect(canvas).toHaveCSS('height', down + 'px')
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
  })
  const image = await page.screenshot({ scale: 'css' })
  if (inspectEdges) {
    const edges = await page.evaluate(async (source) => {
      const picture = new Image()
      picture.src = 'data:image/png;base64,' + source
      await picture.decode()
      const frame = document.createElement('canvas')
      const { width, height } = picture
      frame.width = width
      frame.height = height
      const brush = frame.getContext('2d')!
      brush.drawImage(picture, 0, 0)
      const colours = (x: number, y: number, columns: number, rows: number) =>
        new Set(new Uint32Array(brush.getImageData(x, y, columns, rows).data.buffer)).size
      return [
        colours(0, 0, width, 1),
        colours(0, height - 1, width, 1),
        colours(0, 0, 1, height),
        colours(width - 1, 0, 1, height),
      ]
    }, image.toString('base64'))
    for (const count of edges) expect(count).toBeGreaterThan(1)
  }
  return image
}

export async function safeRoom(page: Page, original: Buffer) {
  await page.evaluate(() => {
    document.body.style.padding = '24px 20px 4px 80px'
  })
  await fillScreen(page, 844, 390)
  const keep = await page.screenshot({ scale: 'css', clip: { x: 132, y: 25, width: 640, height: 360 } })
  expect(keep.equals(original)).toBe(true)
  await page.evaluate(() => {
    document.body.style.removeProperty('padding')
  })
  await fillScreen(page, 640, 360)
}
