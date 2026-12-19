import { type Page, expect } from '@playwright/test'
import { ratio, toRgb } from './contrast.ts'

/** Sample the painted ring at its left midpoint and the word across the middle of the primary button. */
export async function checkTouchContrast(page: Page, ground: string) {
  await page.locator('.touch').evaluate((touch, colour) => {
    touch.style.background = colour
  }, ground)
  const button = await page.locator('.pad.main').boundingBox()
  if (!button) throw new Error('Missing primary button')
  const image = await page.screenshot({
    clip: { x: button.x - 4, y: button.y - 4, width: button.width + 8, height: button.height + 8 },
    scale: 'css',
  })
  const samples = await page.evaluate(async (data) => {
    const picture = new Image()
    picture.src = 'data:image/png;base64,' + data
    await picture.decode()
    const { width, height } = picture
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    const pen = canvas.getContext('2d')!
    pen.drawImage(picture, 0, 0)
    const middle = Math.floor(height / 2)
    const pixels = (left: number, top: number, across: number, down: number) => {
      const bytes = pen.getImageData(left, top, across, down).data
      const colours: [number, number, number][] = []
      for (let at = 0; at < bytes.length; at += 4) colours.push([bytes[at]!, bytes[at + 1]!, bytes[at + 2]!])
      return colours.toSorted((a, b) => a[1] - b[1])
    }
    const ring = pixels(1, middle, 7, 1)
    const word = pixels(Math.floor(width / 4), middle - 5, Math.floor(width / 2), 10)
    return { edge: ring[0]!, border: ring.at(-1)!, stroke: word[0]!, ink: word.at(-1)! }
  }, image.toString('base64'))
  const background = toRgb(ground)
  expect(Math.max(ratio(samples.edge, background), ratio(samples.border, background)), ground).toBeGreaterThanOrEqual(3)
  expect(ratio(samples.ink, samples.stroke), ground).toBeGreaterThanOrEqual(4.5)
}
