// Opens a page where `window.runGame(canvas?)` starts the move-a-shape game with `run`, at https so WebGPU may start.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'

/** What `run` gives back for each game. */
export type Api = {
  ready: boolean
  state(): { tick: number; game: { x: number; y: number } }
  stats(): { ticks: number; renderer: string | null; calls: Record<string, number> }
  touch(action: string, value: boolean | [number, number]): void
}
declare global {
  interface Window {
    runGame(canvas?: HTMLCanvasElement): Api
    games: Api[]
    pads: unknown[]
  }
}

const entry = fileURLToPath(new URL('./page.ts', import.meta.url))
let bundle: string | undefined
const code = (): string =>
  (bundle ??= execFileSync('bun', ['build', entry, '--target=browser', '--format=esm'], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  }))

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
  await page.route('https://run.test/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/page.js') return route.fulfill({ contentType: 'text/javascript', body: code() })
    if (path === '/automata.json') return route.fulfill({ contentType: 'application/json', body: manifest })
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>run</title><body>${body}<script type="module" src="/page.js"></script></body>`,
    })
  })
  await page.goto('https://run.test/')
  await page.waitForFunction(() => 'runGame' in window)
}

/** The colour at `x`, `y` (the canvas's own pixels) of what is on the screen in `selector`, as [r, g, b]. */
export async function pixelOf(page: Page, selector: string, x: number, y: number): Promise<number[]> {
  const shot = (await page.locator(selector).screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(
    async ({ data, px, py }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      // Shrunk to the game's own 160 by 90 pixels, however big the canvas is shown.
      const copy = Object.assign(document.createElement('canvas'), { width: 160, height: 90 })
      const g = copy.getContext('2d') as CanvasRenderingContext2D
      g.drawImage(image, 0, 0, 160, 90)
      return Array.from(g.getImageData(px, py, 1, 1).data.slice(0, 3))
    },
    { data: shot, px: x, py: y },
  )
}
