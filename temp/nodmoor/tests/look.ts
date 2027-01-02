/* oxlint-disable no-await-in-loop -- one person presses one key after another */
// Opens the built game in a real browser, plays keys and keeps pictures: node tests/look.ts <folder> <steps...>
// A step is `shot:name`, `wait:ms`, `hold:KeyD:ms`, `tap:KeyE` or `size:390x844`.
import { chromium, webkit } from '@playwright/test'
import { preview } from 'vite'

const [folder = '.', ...steps] = process.argv.slice(2)
const server = await preview({
  root: import.meta.dirname + '/..',
  build: { outDir: process.env.DIST ?? 'dist' },
  preview: { port: 0, host: '127.0.0.1' },
  logLevel: 'error',
})
const address = server.resolvedUrls!.local[0]!
const browser = await (process.env.BROWSER === 'webkit'
  ? webkit.launch()
  : chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu'] }))
const [width, height] = (process.env.SIZE ?? '1280x720').split('x').map(Number) as [number, number]
const page = await browser.newPage({
  viewport: { width, height },
  hasTouch: !!process.env.TOUCH,
  isMobile: !!process.env.TOUCH && process.env.BROWSER !== 'webkit',
  deviceScaleFactor: Number(process.env.SCALE ?? 1),
  ...(process.env.VIDEO && {
    recordVideo: { dir: folder, size: { width: Math.round(width * 0.6), height: Math.round(height * 0.6) } },
  }),
})
page.on(
  'console',
  (message) => ['error', 'warning'].includes(message.type()) && console.log(message.text().slice(0, 400)),
)
page.on('pageerror', (error) => console.log('PAGE', error.message))
await page.goto(address + (process.env.QUERY ?? ''))
const start = page.getByRole('button', { name: /click to try|new game|play/i }).first()
await start.waitFor({ timeout: 30000 })
if (!process.env.MENU)
  for (let round = 0; round < 4 && (await start.isVisible()); round += 1) {
    await start.click()
    await page.waitForTimeout(700)
  }
await page.waitForTimeout(1800)
for (const step of steps) {
  const [kind, one = '', two = ''] = step.split(':')
  if (kind === 'wait') await page.waitForTimeout(Number(one))
  if (kind === 'shot') await page.screenshot({ path: folder + '/' + one + '.png' })
  if (kind === 'tap') await page.keyboard.press(one)
  if (kind === 'hold') {
    for (const key of one.split('+')) await page.keyboard.down(key)
    await page.waitForTimeout(Number(two))
    for (const key of one.split('+')) await page.keyboard.up(key)
  }
}
if (process.env.VIDEO) {
  await page.close()
  await page.video()!.saveAs(folder + '/' + process.env.VIDEO)
}
await browser.close()
await server.close()
