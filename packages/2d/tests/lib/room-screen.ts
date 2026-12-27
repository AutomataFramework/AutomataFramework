import { expect, type Page } from '@playwright/test'

export async function fillScreen(
  page: Page,
  across: number,
  down: number,
  inspectEdges = across !== 640 && across !== 1280,
) {
  await page.setViewportSize({ width: across, height: down })
  await expect
    .poll(() =>
      page.locator('canvas').evaluate((canvas) => {
        const { left, top, right, bottom } = canvas.getBoundingClientRect()
        return [left, top, right - innerWidth, bottom - innerHeight].every((delta, index) =>
          index < 2 ? delta <= 0 && delta > -1 : delta >= 0 && delta < 1,
        )
      }),
    )
    .toBe(true)
  const image = await page.screenshot({ scale: 'css' })
  if (inspectEdges) {
    const edges = await page.evaluate(async (source) => {
      const picture = new Image()
      picture.src = 'data:image/png;base64,' + source
      await picture.decode()
      const canvas = document.createElement('canvas')
      const { width, height } = picture
      canvas.width = width
      canvas.height = height
      const brush = canvas.getContext('2d')!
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
