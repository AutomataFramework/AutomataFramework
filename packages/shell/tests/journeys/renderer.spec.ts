import { expect, open, test } from '../lib/fixture.ts'

const executablePath = process.env.AUTOMATA_CHROMIUM

test.use({
  launchOptions: {
    ...(executablePath ? { executablePath } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-features=Vulkan', '--disable-vulkan-surface'],
  },
})

test('the game draws on WebGL when the browser has no WebGPU', async ({ page, game }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await open(page, game)
  const hasWebGL = await page
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => canvas.getContext('webgl2') !== null)
  expect(hasWebGL).toBe(true)
})

test('the game prefers WebGPU when the browser can use it', async ({ page, game }) => {
  await open(page, game)
  const hasWebGPU = await page
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => canvas.getContext('webgpu') !== null)
  expect(hasWebGPU).toBe(true)
})
