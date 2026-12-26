import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { RemoteClient, ScreenProblem } from '@automataframework/core'
import { open, screenIs, changeFile } from '../lib/fixture.ts'
import { devGame } from '../lib/live-game.ts'
import { addBay } from '../lib/beacon-bay.ts'

function addFaults(dir: string) {
  const root = join(dir, 'public')
  changeFile(root, 'screens/win.json', (file) => ({
    ...file,
    skin: 'sunrise',
    items: [{ type: 'button', id: 'next', label: 'nextEpisode', does: 'next', main: true, skin: 'panel' }],
  }))
  const entry = join(dir, 'src/main.ts')
  writeFileSync(
    entry,
    readFileSync(entry, 'utf8').replace(
      'const game = testGame',
      `
    import {developModule,connectRemote,memoryPorts,serveRemote} from '@automataframework/core'
    window.__automataModules=()=>[developModule(),{name:'skins',build(){},openRenderer(renderer){
      const [tool,game]=memoryPorts({origin:location.origin,token:'page'})
      serveRemote(renderer,game)
      window.client=connectRemote(tool)
    }}]
    const game = testGame`,
    ),
  )
}

async function menu(page: Page, url: string) {
  await open(page, url)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await expect(page.locator('.screen')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test('A-31c a theme without skins leaves every menu pixel unchanged', async ({ page }) => {
  const live = await devGame()
  try {
    await menu(page, live.url)
    const card = page.locator('.screen')
    const before = await card.screenshot({ animations: 'disabled' })
    await page.route('**/automata.json', async (route) => {
      const response = await route.fetch()
      const file = await response.json()
      file.content.push({ kind: 'theme', id: 'theme', path: 'config/theme.json' })
      await route.fulfill({ json: file })
    })
    await page.route('**/config/theme.json', (route) =>
      route.fulfill({ json: { kind: 'theme', id: 'theme', format: 1 } }),
    )
    await menu(page, live.url)
    await expect(card.locator('svg.shape')).toHaveCount(4)
    expect((await card.screenshot({ animations: 'disabled' })).equals(before)).toBe(true)
  } finally {
    await live.close()
  }
})

function countColour(page: Page, screenshot: Buffer, colour: number) {
  return page.evaluate(
    async ({ png, rgb }) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + png
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, image.width, image.height)
      let count = 0
      for (let at = 0; at < data.length; at += 4) {
        const pixel = data[at]! * 65536 + data[at + 1]! * 256 + data[at + 2]!
        if (pixel === rgb) count++
      }
      return count
    },
    { png: screenshot.toString('base64'), rgb: colour },
  )
}

const sizes = [
  ['phone-portrait', 390, 844],
  ['phone-landscape', 844, 390],
  ['tablet-portrait', 768, 1024],
  ['tablet-landscape', 1024, 768],
  ['desktop', 1280, 720],
] as const

test('A-31c Beacon Bay keeps pixel corners, swaps button faces and checks ink on skin pixels', async ({
  page,
}, info) => {
  const live = await devGame((dir) => {
    addBay(join(dir, 'public'), dir)
    addFaults(dir)
  })
  try {
    await menu(page, live.url)
    const card = page.locator('.screen')
    const button = page.getByRole('button', { name: 'Set sail' })
    const face = button.locator('[data-skin]')
    await expect(button).toBeVisible()
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
    const capture = async (name: string) =>
      page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' })
    const frames = new Set<number>()
    const atSize = async ([name, width, height]: (typeof sizes)[number]) => {
      await page.setViewportSize({ width, height })
      await expect(card.locator(':scope > [data-skin]')).toHaveCSS('border-image-width', '16px')
      await expect(card.locator('.items > div > [data-skin]')).toHaveCSS('border-image-repeat', 'round')
      const back = card.locator('button:not(.primary)')
      const box = await back.boundingBox()
      await expect(back.locator('[data-skin]')).toHaveCSS(
        'border-image-width',
        Math.max(1, Math.floor(Math.round(box!.height) / 24)) * 5 + 'px',
      )
      frames.add((await card.boundingBox())!.width)
      const screenshot = await capture(name)
      if (info.project.name === 'computer') {
        // One ivory source pixel marks the centre of each brass corner.
        const ivory = await countColour(page, screenshot, 0xfff5c0)
        expect(ivory).toBe(4 * 2 * 2)
      }
    }
    // oxlint-disable-next-line no-await-in-loop -- all captures resize the same page
    for (const size of sizes) await atSize(size)
    expect(frames.size).toBeGreaterThanOrEqual(3)
    const state = async (name: string, colour: number) => {
      await expect(face).toHaveCSS('border-image-source', new RegExp('/' + name + '[.]png'))
      // Computed style can change a frame before Chromium paints the new pixels.
      await face.evaluate(async (node) => {
        const image = new Image()
        image.src = getComputedStyle(node).borderImageSource.slice(5, -2)
        await image.decode()
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      const screenshot = await capture(name)
      expect(await countColour(page, screenshot, colour)).toBeGreaterThan(10000)
    }
    await button.hover()
    await state('hover', 0xffe39a)
    await page.mouse.down()
    await state('pressed', 0xed9954)
    await page.mouse.move(2, 2)
    await page.mouse.up()
    await button.evaluate((node) => ((node as HTMLButtonElement).disabled = true))
    await state('disabled', 0xa3b5bd)
    await button.evaluate((node) => ((node as HTMLButtonElement).disabled = false))
    await page.keyboard.press('Tab')
    await button.focus()
    await state('focus', 0x80eddb)
    await button.click()
    await screenIs(page, 'play')
    await page.waitForFunction(() => window['__automata'].state()?.tick > 1)
    const findings = await page.evaluate(async () => {
      const { client } = window as unknown as { client: RemoteClient }
      const found = await client.call('screens.check', {
        screens: ['menu', 'win'],
        sizes: ['desktop'],
        languages: ['en'],
      })
      client.close()
      return found as ScreenProblem[]
    })
    const contrast = findings.filter((problem) => problem.check === 'contrast')
    expect(contrast.map(({ screen, element }) => [screen, element])).toEqual([
      ['win', 'Test Game'],
      ['win', 'You did it!'],
      ['win', 'Next episode'],
    ])
  } finally {
    await live.close()
  }
})
