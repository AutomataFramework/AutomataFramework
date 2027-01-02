/* oxlint-disable no-await-in-loop -- one person presses one key after another */
// Plays the whole game in a real browser with real keys: node tests/browser.ts <folder>
// Build it first with VITE_WATCH=1. SIZE, BROWSER, DIST and TOUCH work as in look.ts.
import { chromium, webkit } from '@playwright/test'
import { preview } from 'vite'
import { places } from '../src/places/index.ts'
import type { Night } from '../src/rules/state.ts'
import { route, story } from './route.ts'

const [folder = '.'] = process.argv.slice(2)
const server = await preview({
  root: import.meta.dirname + '/..',
  build: { outDir: process.env.DIST ?? 'dist' },
  preview: { port: 0, host: '127.0.0.1' },
  logLevel: 'error',
})
const browser = await (process.env.BROWSER === 'webkit'
  ? webkit.launch()
  : chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--enable-gpu'] }))
const [width, height] = (process.env.SIZE ?? '1280x720').split('x').map(Number) as [number, number]
const page = await browser.newPage({
  viewport: { width, height },
  hasTouch: !!process.env.TOUCH,
  ...(process.env.VIDEO && {
    recordVideo: { dir: folder, size: { width: Math.round(width * 0.6), height: Math.round(height * 0.6) } },
  }),
})
const wrong: string[] = []
page.on('console', (message) => message.type() === 'error' && wrong.push(message.text().slice(0, 300)))
page.on('pageerror', (error) => wrong.push('PAGE ' + error.message))
const began = Date.now()
await page.goto(server.resolvedUrls!.local[0]!)
const start = page.getByRole('button', { name: /click to try|new game|play/i }).first()
await start.waitFor({ timeout: 60000 })
console.log('ready after', Date.now() - began, 'ms')
await page.screenshot({ path: folder + '/00-menu.png' })
for (let round = 0; round < 4 && (await start.isVisible()); round += 1) {
  await start.click()
  await page.waitForTimeout(700)
}
await page.waitForTimeout(800)

const read = () => page.evaluate(() => (globalThis as unknown as { night: unknown }).night) as Promise<Night>
let down = new Set<string>()
async function hold(...keys: string[]) {
  for (const key of down) if (!keys.includes(key)) await page.keyboard.up(key)
  for (const key of keys) if (!down.has(key)) await page.keyboard.down(key)
  down = new Set(keys)
}
const keys = { act: 'Space', pinch: 'KeyX' }
const press = async (key: string) => {
  await hold()
  await page.keyboard.press(key, { delay: 60 })
  await page.waitForTimeout(120)
}
/** Walks there with the four move keys, wherever the camera stands. */
async function walk(to: { x: number; z: number }) {
  for (let step = 0; step < 1500; step += 1) {
    const night = await read()
    if (night.trip) return
    const push = route(night, to)
    if (!push) return hold()
    const [sin, cos] = [Math.sin(night.yaw), Math.cos(night.yaw)]
    const [side, front] = [push[0] * cos - push[1] * sin, push[0] * sin + push[1] * cos]
    await hold(
      ...(side > 0.38 ? ['KeyD'] : side < -0.38 ? ['KeyA'] : []),
      ...(front > 0.38 ? ['KeyS'] : front < -0.38 ? ['KeyW'] : []),
    )
    await page.waitForTimeout(16)
  }
  const { x, z, place } = await read()
  throw Error(`never got to ${JSON.stringify(to)} from ${x},${z} in ${places[place]!.id}`)
}
const lost: string[] = []
let shot = 0
const picture = async (name: string) =>
  page.screenshot({ path: `${folder}/${String((shot += 1)).padStart(2, '0')}-${name}.png` })
for (const leg of story) {
  for (let round = 0; leg.wear && round < 7 && (await read()).worn !== leg.wear; round += 1) await press('KeyC')
  // Every other walk is done with the camera turned.
  if (shot % 2) await press('KeyE')
  if (leg.to) await walk(leg.to)
  await picture((places[(await read()).place]?.id ?? 'end') + (leg.has ? '-' + leg.has : ''))
  const done = (night: Night) =>
    (!leg.place || places[night.place]!.id === leg.place) && (!leg.has || night.found.includes(leg.has)) && !night.trip
  for (let round = 0; leg.act && round < 3; round += 1) {
    await press(keys[leg.act as 'act' | 'pinch'])
    for (let wait = 0; wait < 30 && !done(await read()); wait += 1) await page.waitForTimeout(100)
    if (done(await read())) break
    const { x, z, place, trip } = await read()
    lost.push(`${leg.act} in ${places[place]!.id} at ${x.toFixed(2)},${z.toFixed(2)} trip ${!!trip}`)
  }
  const night = await read()
  if (leg.has && !night.found.includes(leg.has)) throw Error('did not get ' + leg.has)
  if (leg.place && places[night.place]!.id !== leg.place) throw Error(`in ${places[night.place]!.id}, not ${leg.place}`)
}
await page.waitForTimeout(1500)
await picture('end')
console.log('presses that did nothing:', lost)
console.log(
  'finished in',
  Math.round((Date.now() - began) / 1000),
  's;',
  (await page.locator('body').innerText()).includes('Good morning') ? 'the ending shows' : 'NO ENDING',
  '; errors:',
  wrong.length,
  wrong.slice(0, 5),
)
if (process.env.VIDEO) {
  await page.close()
  await page.video()!.saveAs(folder + '/' + process.env.VIDEO)
}
await browser.close()
await server.close()
