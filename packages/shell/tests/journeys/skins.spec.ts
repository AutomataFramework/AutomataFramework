import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import type { RemoteClient, ScreenProblem } from '@automataframework/core'
import { answerStartup, open, screenIs, changeFile } from '../lib/fixture.ts'
import { devGame } from '../lib/live-game.ts'
import { addBay } from '../lib/beacon-bay.ts'

function addClient(dir: string) {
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

async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'))
  for (let step = 0; step < 10; step++) {
    // oxlint-disable-next-line no-await-in-loop -- advance from the current keyboard position
    await page.keyboard.press('Tab')
    // oxlint-disable-next-line no-await-in-loop
    if (await target.evaluate((node) => node.matches(':focus-visible'))) return
  }
  throw Error('Tab did not reach ' + target)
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

async function inspectColour(page: Page, screenshot: Buffer, colour: number, control?: Locator, panel = false) {
  const box = await control?.boundingBox()
  if (control && !box) throw Error('Missing skin bounds')
  return page.evaluate(
    async ({ png, fill, bounds, isPanel }) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + png
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      // Cropping during capture makes WebKit rescale fractional bounds. Read the original device pixels.
      const ratio = bounds ? devicePixelRatio : 0
      const { data, width, height } = bounds
        ? context.getImageData(
            Math.round(bounds.x * ratio),
            Math.round(bounds.y * ratio),
            Math.round(bounds.width * ratio),
            Math.round(bounds.height * ratio),
          )
        : context.getImageData(0, 0, image.width, image.height)
      const inset = Math.ceil((isPanel ? 12 : 8) * ratio)
      const channels = [fill >> 16, (fill >> 8) & 255, fill & 255]
      const failures = new Set<number>()
      let count = 0
      for (let y = inset; y < height - inset; y++)
        for (let x = inset; x < width - inset; x++) {
          if (isPanel) {
            if ((x < 20 * ratio || x > width - 20 * ratio) && (y < 20 * ratio || y > height - 20 * ratio)) continue
          } else if (ratio) {
            // Cross both joins, outside the lettering, chevron and decorative corner studs.
            if (x > width * 0.3 && x < width * 0.7) continue
            if ((x < 16 * ratio || x > width - 42 * ratio) && (y < 16 * ratio || y > height - 16 * ratio)) continue
            if (x > width - 42 * ratio && x < width - 16 * ratio) continue
          }
          const at = 4 * (x + y * width)
          if (channels.every((channel, index) => Math.abs(data[at + index]! - channel) <= 2)) count++
          else if (ratio) failures.add(data[at]! * 65536 + data[at + 1]! * 256 + data[at + 2]!)
        }
      return { count, failures: [...failures] }
    },
    { png: screenshot.toString('base64'), fill: colour, bounds: box, isPanel: panel },
  )
}

async function checkBorder(frame: Locator, width: number) {
  await expect(frame).toBeVisible()
  const actual = () =>
    frame.evaluate((node) => {
      const style = getComputedStyle(node, '::before')
      return (
        parseFloat(style.borderImageWidth) *
        new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform).a *
        devicePixelRatio
      )
    })
  const ratio = await frame.evaluate(() => devicePixelRatio)
  await expect.poll(actual).toBeCloseTo(Math.round(width * ratio), 2)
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
    addClient(dir)
    const root = join(dir, 'public')
    changeFile(root, 'screens/win.json', (file) => ({
      ...file,
      skin: 'sunrise',
      items: [{ type: 'button', id: 'next', label: 'nextEpisode', does: 'next', main: true, skin: 'panel' }],
    }))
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
    const widths = new Set<number>()
    const atSize = async ([name, width, height]: (typeof sizes)[number]) => {
      await page.setViewportSize({ width, height })
      await checkBorder(card.locator(':scope > [data-skin]'), 16)
      await expect(card.locator('.items > div > [data-skin]')).toHaveCSS('border-image-repeat', 'round')
      const back = card.locator('button:not(.primary)')
      await expect(back).toHaveCSS('justify-content', 'center')
      await expect(back.locator('[data-skin]')).toHaveCSS('border-image-repeat', 'round')
      await checkBorder(back.locator('[data-skin]'), 10)
      widths.add((await card.boundingBox())!.width)
      const screenshot = await capture(name)
      if (info.project.name === 'computer') {
        // One ivory source pixel marks the centre of each brass corner.
        const { count: ivory } = await inspectColour(page, screenshot, 0xfff5c0)
        expect(ivory).toBe(4 * 2 * 2)
      }
    }
    // oxlint-disable-next-line no-await-in-loop -- all captures resize the same page
    for (const size of sizes) await atSize(size)
    expect(widths.size).toBeGreaterThanOrEqual(3)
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
      expect((await inspectColour(page, screenshot, colour)).count).toBeGreaterThan(10000)
    }
    const slate = card.locator('button:not(.primary)')
    const hover = await page.evaluate(() => matchMedia('(hover: hover)').matches)
    await slate.hover()
    await expect(slate.locator('[data-skin]')).toHaveCSS(
      'border-image-source',
      hover ? /slate-hover[.]png/ : /slate[.]png/,
    )
    await page.mouse.down()
    await expect(slate.locator('[data-skin]')).toHaveCSS('border-image-source', /slate-pressed[.]png/)
    await page.mouse.move(2, 2)
    await page.mouse.up()
    await button.hover()
    if (hover) await state('hover', 0xffe39a)
    else await expect(face).toHaveCSS('border-image-source', /sail[.]png/)
    await page.mouse.down()
    await state('pressed', 0xed9954)
    await page.mouse.move(2, 2)
    await page.mouse.up()
    await button.evaluate((node) => ((node as HTMLButtonElement).disabled = true))
    await state('disabled', 0xa3b5bd)
    await button.evaluate((node) => ((node as HTMLButtonElement).disabled = false))
    await tabTo(page, button)
    await state('focus', 0x80eddb)
    await button.click()
    await screenIs(page, 'play')
    await page.waitForFunction(() => window['__automata'].state()?.tick > 1)
    const findings = await page.evaluate(async () => {
      const { client } = window as unknown as { client: RemoteClient }
      const found = await client.call('screens.check', {
        screens: ['pick-language', 'flashing-warning', 'menu', 'pause', 'settings', 'win'],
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

test('A-31c Beacon Bay keeps primary actions, keyboard sliders and accessible palettes legible', async ({ page }) => {
  const live = await devGame((dir) => {
    addBay(join(dir, 'public'), dir)
    addClient(dir)
  })
  try {
    await open(page, live.url, '', 'left')
    const primary = page.locator('button.primary')
    await expect(primary).toHaveText('Go on')
    await expect(primary.locator('svg.shape .body')).toHaveCSS('fill', 'rgb(255, 201, 106)')
    await primary.dispatchEvent('click')
    await expect(primary).toHaveText(/let.s play/)
    await expect(primary.locator('svg.shape .body')).toHaveCSS('fill', 'rgb(255, 201, 106)')
    await answerStartup(page)
    const send = (event: string) => page.evaluate((e) => window['__automata'].send(e), event)
    await send('skip')
    await screenIs(page, 'menu')
    // WebKit needs a real interaction to give the document keyboard focus.
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('button', { name: 'Sound' }).click()
    await screenIs(page, 'sound')
    await tabTo(page, page.getByRole('slider').first())
    const slider = page.locator('label:has(input:focus-visible)')
    await expect(slider).toHaveCSS('outline-style', 'solid')
    await expect(slider).toHaveCSS('outline-width', '3px')
    await checkBorder(slider.locator('[data-skin]'), 10)
    await send('back')
    await send('back')
    await send('new-game')
    await page.waitForFunction(() => window['__automata'].state()?.tick > 1)
    await send('pause')
    await screenIs(page, 'pause')
    await expect(primary.locator('svg.shape .body')).toHaveCSS('fill', 'rgb(255, 201, 106)')
    const check = async (contrast: number, palette: number) => {
      const problems = await page.evaluate(
        async (options) => {
          const { client } = window as unknown as { client: RemoteClient }
          await client.call('access.preview', options)
          return (await client.call('screens.check', {
            screens: ['pick-language', 'flashing-warning', 'menu', 'pause', 'settings', 'win', 'sound'],
            sizes: ['desktop'],
            languages: ['en'],
          })) as ScreenProblem[]
        },
        { contrast, palette },
      )
      expect(problems.filter((problem) => problem.check === 'contrast')).toEqual([])
      if (contrast || palette) await expect(page.locator('.screen [data-skin]')).toHaveCount(0)
      else await expect(page.locator('.screen > [data-skin]')).toBeVisible()
    }
    await check(0, 0)
    await check(1, 0)
    await check(2, 0)
    await expect(page.locator('.screen button:not(.primary)').first().locator('.body')).toHaveCSS(
      'fill',
      'rgb(255, 255, 255)',
    )
    await check(0, 1)
    await check(0, 2)
    await check(0, 3)
    await check(0, 0)
    await send('save')
    await screenIs(page, 'save')
    const slot = page.locator('button.save').filter({ hasText: 'Save 1' })
    await expect(slot.locator('svg.shape')).toBeVisible()
    await slot.click()
    await expect(slot.locator('[data-skin]')).toBeVisible()
    await expect(slot).toHaveCSS('transform', 'none')
  } finally {
    await live.close()
  }
})

for (const ratio of [1, 1.25, 1.5, 2]) {
  test.describe('Windows scale ' + ratio, () => {
    test.use({ deviceScaleFactor: ratio, viewport: { width: 1280, height: 720 } })
    test('A-31c button and panel skins align in RTL and have no seams without example styles', async ({
      page,
    }, info) => {
      const live = await devGame((dir) => addBay(join(dir, 'public'), dir))
      try {
        await page.route('**/bay.css', (route) => route.fulfill({ contentType: 'text/css', body: '' }))
        await menu(page, live.url)
        await page.mouse.move(1, 1)
        expect(await page.evaluate(() => devicePixelRatio)).toBe(ratio)
        const shot = await page.screenshot({ animations: 'disabled', path: info.outputPath('buttons.png') })
        const check = async (name: string, fill: number) => {
          const button = page.getByRole('button', { name })
          const { count, failures } = await inspectColour(page, shot, fill, button)
          expect(count).toBeGreaterThan(10000)
          expect(failures, name).toEqual([])
        }
        await check('Set sail', 0xffc96a)
        await check('Settings', 0x23506b)
        const card = page.locator('.screen')
        const panel = await page.screenshot({
          animations: 'disabled',
          style: '.screen > :not([data-skin]) { visibility: hidden }',
          path: info.outputPath('panel.png'),
        })
        const { count, failures } = await inspectColour(page, panel, 0x15324b, card, true)
        expect(count).toBeGreaterThan(100000)
        expect(failures).toEqual([])
        await card.evaluate((node) => node.setAttribute('dir', 'rtl'))
        const offsets = await card.locator('[data-skin]').evaluateAll((frames) =>
          frames.map((frame) => {
            const control = frame.parentElement!
            const box = control.getBoundingClientRect()
            const skin = frame.getBoundingClientRect()
            return [
              skin.x - box.x,
              skin.y - box.y,
              skin.width - box.width,
              skin.height - box.height,
              control.scrollWidth - control.clientWidth,
            ]
          }),
        )
        expect(offsets).toHaveLength(4)
        for (const offset of offsets) expect(offset).toEqual([0, 0, 0, 0, 0])
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
        if (info.project.name === 'computer' && ratio === 1.25) {
          const session = await page.context().newCDPSession(page)
          const sail = card.locator('[data-skin="sail"]')
          const size = () => sail.evaluate((node) => [node.clientWidth, node.clientHeight])
          const before = await size()
          const changeScale = async (deviceScaleFactor: number) => {
            await session.send('Emulation.setDeviceMetricsOverride', {
              // Chromium dispatches the resolution change on a viewport update. Keep the control the same size.
              width: deviceScaleFactor === ratio ? 1280 : 1279,
              height: 720,
              mobile: false,
              deviceScaleFactor,
            })
            await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBe(deviceScaleFactor)
            expect(await size()).toEqual(before)
            await checkBorder(sail, 10)
          }
          await changeScale(1.5)
          await changeScale(1.25)
          await session.detach()
        }
      } finally {
        await live.close()
      }
    })
  })
}
