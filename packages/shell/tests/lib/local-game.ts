import type { Page } from '@playwright/test'
import { changeFile, framed, frames, open, expect } from './fixture.ts'
import { keep, send } from './notice-page.ts'
import { builtWithSix } from './six-languages.ts'

export async function localGame(page: Page, least = 2, language = 'en', textSize = 0, server?: string) {
  const game = await framed(
    (await builtWithSix(!!server)).built,
    {
      topBar: {},
      controlsBanner: true,
      turnSideways: false,
      flashingWarning: false,
      gpuWarning: false,
    },
    { start: 'own' },
  )
  if (server) changeFile(game.dir, 'config/online.json', (file) => ({ ...file, server }))
  changeFile(game.dir, 'screens/flow.json', (file) => {
    const screens = file.screens as Record<string, { on: Record<string, string> }>
    screens.menu!.on['new-game'] = 'join'
    return {
      ...file,
      players: { least, most: 4 },
      screens: { ...screens, join: { screen: 'join', on: { start: 'play', back: 'menu' } } },
    }
  })
  changeFile(game.dir, 'config/controls.json', (file) => ({
    ...file,
    players: [
      {},
      { keys: { jump: ['KeyF'], move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'] } },
      { keys: { jump: [], move: [] } },
      { keys: { jump: [], move: [] } },
    ],
  }))
  changeFile(game.dir, 'screens/hud.json', (file) => ({
    ...file,
    items: [0, 1, 2, 3].map((player) => ({
      type: 'text',
      shows: 'game.score',
      label: 'stars',
      where: ['top-left', 'top', 'bottom-left', 'bottom-right'][player],
      player,
    })),
  }))
  if (!server) {
    await page.clock.install()
    await page.addInitScript(() => {
      const pads = Array.from({ length: 4 }, (_, index) => ({
        index,
        connected: true,
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
      }))
      Object.defineProperty(navigator, 'getGamepads', { value: () => pads })
    })
  }
  await keep(page, { language, textSize, flashSeen: true })
  await open(page, game.url)
  await send(page, 'skip')
  return game
}
export async function pad(
  page: Page,
  index: number,
  action: 'press' | 'back' | 'disconnect' | 'right' | 'stop' = 'press',
) {
  if (action === 'press' || action === 'back') {
    const button = action === 'back' ? 1 : 0
    const setButton = (pressed: boolean) =>
      page.evaluate(
        ([id, number, down]) => {
          Object.assign(navigator.getGamepads()[id]!.buttons[number]!, { pressed: down, value: Number(down) })
        },
        [index, button, pressed] as const,
      )
    // Give each edge its own polls without a slow frame turning a tap into a hold to leave.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500)
    try {
      await setButton(true)
      await page.clock.runFor(32)
      await setButton(false)
      await page.clock.runFor(32)
    } finally {
      await page.clock.resume()
    }
    return
  }
  await page.evaluate(
    ([id, what]) => {
      const device = navigator.getGamepads()[id]!
      if (what === 'disconnect') Object.assign(device, { connected: false })
      else Object.assign(device.axes, { 0: what === 'right' ? 1 : 0 })
    },
    [index, action] as const,
  )
  await frames(page, 3)
}
export async function fits(page: Page) {
  const broken = await page
    .locator('.view button:visible,.view .join,.view .personal')
    .evaluateAll((buttons) =>
      buttons
        .filter(
          (button) => button.scrollWidth > button.clientWidth + 1 || button.scrollHeight > button.clientHeight + 1,
        )
        .map((button) => button.textContent),
    )
  expect(broken).toEqual([])
}
export async function stationary(page: Page) {
  const heading = page.locator('.view h1')
  await expect(heading).toBeVisible()
  const before = await heading.boundingBox()
  return async () => {
    const after = await heading.boundingBox()
    expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(after!.x - before!.x)).toBeLessThanOrEqual(0.5)
    await fits(page)
  }
}
