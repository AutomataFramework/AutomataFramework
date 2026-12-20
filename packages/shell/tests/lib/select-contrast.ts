import { expect, type Locator } from '@playwright/test'
import { ratio } from './contrast.ts'

/** Compare the lightest and darkest painted pixels inside the piece, excluding its outer corners. */
export async function painted(piece: Locator) {
  const image = await piece.screenshot({ scale: 'css' })
  const pair = await piece.evaluate(async (_, data) => {
    const picture = new Image()
    picture.src = 'data:image/png;base64,' + data
    await picture.decode()
    const { width, height } = picture
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    const pen = canvas.getContext('2d')!
    pen.drawImage(picture, 0, 0)
    const pixels = pen.getImageData(8, 4, width - 16, height - 8).data
    type Colour = [number, number, number]
    let dark: Colour = [255, 255, 255],
      light: Colour = [0, 0, 0]
    const sum = ([red, green, blue]: Colour) => red + green + blue
    for (let index = 0; index < pixels.length; index += 4) {
      const colour: Colour = [pixels[index]!, pixels[index + 1]!, pixels[index + 2]!]
      if (sum(colour) < sum(dark)) dark = colour
      if (sum(colour) > sum(light)) light = colour
    }
    return { dark, light }
  }, image.toString('base64'))
  return ratio(pair.dark, pair.light)
}

export async function checkSelectContrast(piece: Locator) {
  const shell = piece.page().locator('.automata-shell')
  const normal = await painted(piece)
  await shell.evaluate((node) => node.classList.add('contrast-2'))
  try {
    expect(normal).toBeGreaterThanOrEqual(4.5)
    expect(await painted(piece)).toBeGreaterThanOrEqual(normal)
  } finally {
    await shell.evaluate((node) => node.classList.remove('contrast-2'))
  }
}
