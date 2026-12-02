// What the 3D journeys share: the blockout built the way a game builds, served once for each worker, and ways to walk
// it and read where the player and the camera are.
import { fileURLToPath } from 'node:url'
import { type Page, test as base, expect } from '@playwright/test'
import { buildTestGame, serve } from '../../../shell/tests/lib/test-game.ts'

type View = { mode: string; area: string; tier: string; cut: string[]; stepped: number }
type Automata = {
  ready: boolean
  state(): {
    tick: number
    cutscene?: unknown
    objective?: string
    camera?: { yaw: number; pitch: number; zoom: number }
    game: { player: [number, number, number] }
  }
  stats(): { camera: string | null; view: View | null; renderer: string | null; cap: number; frames?: number }
  feed(inputs: unknown): void
  touch(action: string, value: boolean | [number, number], player?: number): void
  screen?(): string
}
declare global {
  /** The page as the 3D journeys see it (the shell's own tests see `window.__automata` their way). */
  type BlockoutWindow = { ['__automata']: Automata; runBlockout?: (canvas?: HTMLCanvasElement) => Automata }
}

const blockout = fileURLToPath(new URL('../fixtures/blockout/', import.meta.url))

export const test = base.extend<{ game: string }, { served: { url: string } }>({
  served: [
    // oxlint-disable-next-line no-empty-pattern -- Playwright reads the fixtures a function wants from its first argument
    async ({}, use) => {
      const server = await serve(await buildTestGame(blockout))
      await use({ url: server.url })
      await server.close()
    },
    { scope: 'worker' },
  ],
  game: async ({ served }, use) => use(served.url),
})
export { expect }

/** Opens the blockout (`page` is `index.html` with the shell, or `bare.html`) and waits for its first frame. */
export async function open(page: Page, url: string, path = 'index.html'): Promise<void> {
  const heard: string[] = []
  page.on('pageerror', (error) => heard.push(`error: ${error.message}`))
  page.on('console', (message) => message.type() === 'error' && heard.push(`console: ${message.text()}`))
  await page.goto(`${url}${path}`)
  if (path !== 'index.html') return
  try {
    await page.waitForFunction(() => (window as unknown as BlockoutWindow)['__automata']?.ready === true, undefined, {
      timeout: 30_000,
    })
  } catch {
    const words = await page.evaluate(() => document.body.innerText.slice(0, 300)).catch(() => '(no page)')
    throw new Error(`The blockout never drew its first frame. The page said "${words}". Heard: ${heard.join(' | ')}`)
  }
}

export const where = (page: Page): Promise<[number, number, number]> =>
  page.evaluate(() => (window as unknown as BlockoutWindow)['__automata'].state().game.player)
export const view = (page: Page): Promise<View | null> =>
  page.evaluate(() => (window as unknown as BlockoutWindow)['__automata'].stats().view)
export const yaw = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as BlockoutWindow)['__automata'].state().camera?.yaw ?? 0)
export const zoom = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as BlockoutWindow)['__automata'].state().camera?.zoom ?? 1)

/** Waits until the camera is in `mode`; when it never is, says where the player stood and what the camera was. */
export async function modeIs(page: Page, mode: string, timeout = 30_000): Promise<void> {
  try {
    await page.waitForFunction((m) => (window as unknown as BlockoutWindow)['__automata'].stats().camera === m, mode, {
      timeout,
    })
  } catch {
    throw new Error(
      `Waited for the ${mode} camera, but it was ${JSON.stringify(await view(page))} at ${await where(page)}.`,
    )
  }
}

/** Waits for `ticks` more game ticks. */
export async function ticks(page: Page, count: number): Promise<void> {
  const from = await page.evaluate(() => (window as unknown as BlockoutWindow)['__automata'].state().tick)
  await page.waitForFunction(
    ([f, n]) => (window as unknown as BlockoutWindow)['__automata'].state().tick >= (f ?? 0) + (n ?? 0),
    [from, count],
  )
}

/** A stand-in gamepad: `navigator.getGamepads()` answers with it, and `window.__pad` holds its sticks and buttons. */
export async function padStandIn(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = {
      id: 'stand-in pad',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    }
    Object.assign(window, { __pad: pad })
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null] })
  })
}

/** Pushes the stand-in pad's sticks: `[left x, left y, right x, right y]`. */
export const padAxes = (page: Page, axes: [number, number, number, number]): Promise<void> =>
  page.evaluate((a) => {
    const pad = (window as unknown as Record<string, { axes: number[] }>)['__pad']
    if (!pad) return
    pad.axes = [...a]
  }, axes)

/** Holds or lets go of a stand-in pad button. */
export const padButton = (page: Page, button: number, down: boolean): Promise<void> =>
  page.evaluate(
    ([b, d]) => {
      const pad = (window as unknown as Record<string, { buttons: { pressed: boolean; value: number }[] }>)['__pad']
      const one = pad?.buttons[b as number]
      if (one) Object.assign(one, { pressed: d, value: d ? 1 : 0 })
    },
    [button, down] as const,
  )

/** The middle of the canvas on the page, and its size. */
export async function canvasBox(page: Page): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await page.locator('canvas').first().boundingBox()
  if (!box) throw new Error('The game has no canvas on the page.')
  return box
}

/** How many pixels of the canvas have the player's own red (the capsule), counted from a screenshot of it. */
export async function playerPixels(page: Page): Promise<number> {
  const shot = (await page.locator('canvas').first().screenshot()).toString('base64')
  return page.evaluate(async (png) => {
    const picture = new Image()
    picture.src = `data:image/png;base64,${png}`
    await picture.decode()
    const copy = document.createElement('canvas')
    copy.width = picture.width
    copy.height = picture.height
    const pen = copy.getContext('2d')
    if (!pen) return 0
    pen.drawImage(picture, 0, 0)
    const data = pen.getImageData(0, 0, copy.width, copy.height).data
    let count = 0
    for (let n = 0; n < data.length; n += 4) {
      const [r, g, b] = [data[n] ?? 0, data[n + 1] ?? 0, data[n + 2] ?? 0]
      if (r > 120 && r > g * 1.7 && r > b * 1.4) count += 1
    }
    return count
  }, shot)
}
