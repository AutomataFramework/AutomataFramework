// Opens a page where `window.runGame(canvas?)` starts the move-a-shape game with `module2D()`, at https so WebGPU may start.
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { bundle } from '../../../../../tests/lib/bundle.ts'

/** What the fixture gives back for each game. */
type Api = {
  ready: boolean
  state(): { tick: number; game: { x: number; y: number } }
  stats(): { ticks: number; renderer: string | null; calls: Record<string, number> }
  touch(action: string, value: boolean | [number, number]): void
}
declare global {
  interface Window {
    runGame(canvas?: HTMLCanvasElement): Api
    runWalker(): Api
    games: Api[]
    pads: unknown[]
  }
}

const entry = fileURLToPath(new URL('./page.ts', import.meta.url))
let built: Promise<string> | undefined
const code = (): Promise<string> => (built ??= bundle(entry))

const manifest = JSON.stringify({
  format: 1,
  id: 'move-a-shape',
  name: 'Move a shape',
  size: [160, 90],
  languages: ['en'],
  start: 'play',
  content: [],
  assets: [],
})

export async function openRunPage(page: Page, body = ''): Promise<void> {
  await page.route('https://run.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/page.js') return route.fulfill({ contentType: 'text/javascript', body: await code() })
    if (path === '/automata.json') return route.fulfill({ contentType: 'application/json', body: manifest })
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>run</title><body>${body}<script type="module" src="/page.js"></script></body>`,
    })
  })
  await page.goto('https://run.test/')
  await page.waitForFunction(() => 'runGame' in window)
}

/** The colour at `x`, `y` of the game's 160 by 90 pixels in a picture, which shows them across `part`, as [r, g, b]. */
function pixelIn(page: Page, shot: Buffer, x: number, y: number, part?: number[]): Promise<number[]> {
  return page.evaluate(
    async ({ data, px, py, area }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const [left = 0, top = 0, width = image.width, height = image.height] = area ?? []
      const copy = Object.assign(document.createElement('canvas'), { width: 160, height: 90 })
      const g = copy.getContext('2d') as CanvasRenderingContext2D
      g.drawImage(image, left, top, width, height, 0, 0, 160, 90)
      return Array.from(g.getImageData(px, py, 1, 1).data.slice(0, 3))
    },
    { data: shot.toString('base64'), px: x, py: y, area: part },
  )
}

/** The colour at `x`, `y` (the canvas's own pixels) of what is on the screen in `selector`, as [r, g, b]. */
export async function pixelOf(page: Page, selector: string, x: number, y: number): Promise<number[]> {
  return pixelIn(page, await page.locator(selector).screenshot({ scale: 'css' }), x, y)
}

/**
 * The colour at `x`, `y` of the game's own pixels in a game filling the window (step 10c): the canvas covers the
 * window, with the 160 by 90 part always seen whole in its middle, as big as it fits.
 */
export async function seenPixelOf(page: Page, x: number, y: number): Promise<number[]> {
  const [width, height] = await page.evaluate(() => [window.innerWidth, window.innerHeight])
  const scale = Math.min((width ?? 0) / 160, (height ?? 0) / 90)
  const part = [((width ?? 0) - 160 * scale) / 2, ((height ?? 0) - 90 * scale) / 2, 160 * scale, 90 * scale]
  return pixelIn(page, await page.locator('canvas').screenshot({ scale: 'css' }), x, y, part)
}
