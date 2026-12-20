import { readFileSync, writeFileSync } from 'node:fs'
import { changeFile, expect, open, ownCopy, screenIs, test } from '../lib/fixture.ts'
import { setRoundSeconds } from '../lib/test-game.ts'
import { compare } from '../lib/film-pixels.ts'
const png = (bytes: Buffer) => 'data:image/png;base64,' + bytes.toString('base64')
test.use({ deviceScaleFactor: 1, hasTouch: false, isMobile: false })
test('G31, G38, G45: the saved Spanish frame matches the replay above the bar', async ({
  page,
  served,
  browserName,
}, testInfo) => {
  const scene = { language: 'es', textSize: 2, contrast: 2, width: 1280, height: 1344 }
  const copy = await ownCopy(served.built)
  try {
    setRoundSeconds(copy.dir, 4)
    changeFile(copy.dir, 'screens/hud.json', (file) => ({
      ...file,
      items: [
        { type: 'text', shows: 'game.seconds', label: 'time', where: 'top-left' },
        { type: 'count', shows: 'game.seconds', of: 4, icon: 'star', label: 'stars', where: 'top' },
        { type: 'bar', shows: 'game.health', of: 100, label: 'stars', where: 'top-left' },
        { type: 'bar', shows: 'game.health', of: 100, label: 'stars', where: 'top-left', temporary: true },
      ],
    }))
    await page.setViewportSize({ width: scene.width, height: scene.height })
    await page.addInitScript(
      ({ language, textSize, contrast }) =>
        localStorage.setItem(
          'automata:test-game:settings',
          JSON.stringify({
            language,
            textSize,
            contrast,
            captions: true,
            graphics: 3,
            languagePicked: true,
            flashSeen: true,
            gpuNoted: true,
            hitFlash: true,
          }),
        ),
      scene,
    )

    await page.clock.install()
    await open(page, copy.url, '?feedback&film')
    await page.evaluate(() => {
      window['__automata'].send('skip')
      window['__automata'].send('new-game')
    })
    await screenIs(page, 'lose')
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    await page.evaluate(() => {
      const game = window as unknown as {
        ownEvents: { on(name: string, fn: (items: { type: string }[]) => void): void }
      }
      game.ownEvents.on('feedback', (items) => {
        if (!items.some((item) => item.type === 'flash')) return
        const instant = performance.now()
        performance.now = () => instant
        queueMicrotask(() => document.querySelector<HTMLButtonElement>('.replay-bar .play')?.click())
      })
      window['__automata'].send('watch-replay')
    })
    await page.clock.runFor(1650)
    await expect(page.locator('.hit-edge')).toBeVisible()
    await expect(page.locator('.temporary.warn')).toHaveCSS('opacity', '1')
    await page.evaluate(() => document.fonts.ready.then(() => true))
    const state = () =>
      page.evaluate(() => [
        window['__automata'].hash(),
        window['__automata'].state().tick,
        document.querySelector('.replay-bar .line')?.getAttribute('aria-valuenow'),
      ])
    const before = await state()
    const picture = async () => {
      const download = page.waitForEvent('download')
      await page.locator('.film-buttons button').last().dispatchEvent('click')
      return readFileSync(await (await download).path())
    }
    const saved = await picture()
    await page.locator('.hud .sr-only').evaluate((label) => (label.textContent = 'HIDDEN SENTINEL'))
    expect((await picture()).equals(saved)).toBe(true)
    expect(await state()).toEqual(before)
    await page.addStyleTag({ content: '[data-film="out"]{visibility:hidden!important}' })
    const clip = await page.locator('.automata-shell .layer').boundingBox()
    const screenshot = await page.screenshot({ clip: clip! })
    writeFileSync(testInfo.outputPath('browser.png'), screenshot)
    writeFileSync(testInfo.outputPath('saved.png'), saved)
    const { fraction, strong, parts } = await page.evaluate(compare, { paint: png(saved), browser: png(screenshot) })
    expect(parts).toHaveLength(7)
    for (const part of parts) expect(part.delta, part.name).toBeLessThanOrEqual(2)
    expect(strong).toBeLessThan(0.0025)
    expect(fraction).toBeLessThan(browserName === 'webkit' ? 0.0092 : 0.0081)
  } finally {
    await copy.close()
  }
})

test('G34–G36, G39, G41, G43, G46: each filmed tick has its own HUD and effects, even across a hidden tab', async ({
  page,
  served,
}) => {
  test.setTimeout(120000)
  const copy = await ownCopy(served.built)
  try {
    setRoundSeconds(copy.dir, 6)
    changeFile(copy.dir, 'screens/hud.json', (file) => ({
      ...file,
      items: [
        { type: 'text', shows: 'game.seconds', label: 'time', where: 'top' },
        { type: 'bar', shows: 'game.health', of: 100, label: 'stars', where: 'top-left', temporary: true },
      ],
    }))
    await page.setViewportSize({ width: 540, height: 420 })
    await page.addInitScript(() =>
      localStorage.setItem(
        'automata:test-game:settings',
        JSON.stringify({ captions: true, language: 'en', languagePicked: true, flashSeen: true, gpuNoted: true }),
      ),
    )
    await open(page, copy.url, '?feedback&film')
    await page.evaluate(() => {
      window['__automata'].send('skip')
      window['__automata'].send('new-game')
    })
    await screenIs(page, 'lose')
    await page.evaluate(() => window['__automata'].send('watch-replay'))
    await expect(page.locator('.film-video')).toBeVisible()
    await page.keyboard.press('Space')
    const area = () => page.evaluate(() => window['__automata'].view().uncovered)
    const before = await area()
    const records = await page.evaluateHandle(() => {
      const ticks: {
        tick: number
        seconds: string
        caption: boolean
        temporary: boolean
        sign: boolean
        silent: boolean
      }[] = []
      const prototype = CanvasRenderingContext2D.prototype
      const draw = prototype.drawImage
      prototype.drawImage = new Proxy(draw, {
        apply(target, pen, args) {
          if (
            args[0] === document.querySelector('canvas[style*="touch-action"]') &&
            document.querySelector('.filming') &&
            !pen.canvas.isConnected &&
            pen.canvas.width > 300
          ) {
            ticks.push({
              tick: window['__automata'].state().tick,
              seconds: document.querySelector('.hud .text b')!.textContent!,
              caption: !!document.querySelector('.caption'),
              temporary: !!document.querySelector('.temporary'),
              sign: !!document.querySelector('.signpost'),
              silent:
                !!document.querySelector('.hud[aria-hidden=true]') &&
                !!document.querySelector('[aria-hidden=true] .captions'),
            })
          }
          return Reflect.apply(target, pen, args)
        },
      })
      return ticks
    })
    const video = page.waitForEvent('download', { timeout: 90000 })
    await page.locator('.film-video').press('Enter')
    await page.waitForFunction(
      () => Number(document.querySelector('.film-bar .made')?.getAttribute('aria-valuenow')) >= 5,
    )
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    const paused = await records.evaluate((items) => items.length)
    await page.waitForTimeout(5000)
    expect(await records.evaluate((items) => items.length)).toBe(paused)
    expect(await area()).toEqual(before)
    await page.evaluate(() => {
      Reflect.deleteProperty(document, 'hidden')
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await video
    const frames = await records.jsonValue()
    expect(frames.map((frame) => frame.tick)).toEqual(Array.from({ length: 360 }, (_, index) => index + 1))
    expect(frames.every((frame) => frame.silent)).toBe(true)
    expect(frames.filter((frame) => frame.caption)).toHaveLength(240)
    expect(frames.filter((frame) => frame.temporary)).toHaveLength(120)
    expect(frames[0]?.sign).toBe(false)
    expect(frames[90]?.sign).toBe(true)
    expect(frames[20]?.seconds).not.toEqual(frames[200]?.seconds)
    expect(await area()).toEqual(before)
    await expect(page.locator('.film-video')).toBeFocused()
    let downloads = 0
    page.on('download', () => downloads++)
    await page.locator('.film-video').click()
    await expect(page.locator('.film-bar')).toBeVisible()
    await page.setViewportSize({ width: 480, height: 360 })
    await expect(page.locator('.film-bar')).toHaveCount(0)
    expect(downloads).toBe(0)
  } finally {
    await copy.close()
  }
})

test('G32, G33, G40–G42: a portrait picture includes the edges and counter, Game only persists and grows sharp pixels', async ({
  page,
  served,
}) => {
  const copy = await ownCopy(served.built)
  try {
    setRoundSeconds(copy.dir, 2)
    changeFile(copy.dir, 'automata.json', (file) => ({
      ...file,
      grows: 'none',
      content: [...(file.content as unknown[]), { id: 'theme', kind: 'theme', path: 'config/theme.json' }],
    }))
    writeFileSync(
      copy.dir + '/config/theme.json',
      JSON.stringify({ format: 1, id: 'theme', kind: 'theme', pixelArt: true }),
    )
    await page.setViewportSize({ width: 640, height: 960 })
    await page.addInitScript(() => {
      const key = 'automata:test-game:settings'
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify({ language: 'en', frameCounter: true, languagePicked: true, flashSeen: true, gpuNoted: true }),
        )
    })
    const start = async () => {
      await open(page, copy.url)
      await page.evaluate(() => {
        window['__automata'].send('skip')
        window['__automata'].send('new-game')
      })
      await screenIs(page, 'lose')
      await page.evaluate(() => window['__automata'].send('watch-replay'))
      await expect(page.locator('.replay-bar')).toBeVisible()
      await page.keyboard.press('Space')
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    }
    const picture = async () => {
      const download = page.waitForEvent('download')
      await page.locator('.film-buttons button').last().click()
      return readFileSync(await (await download).path())
    }
    await start()
    await expect(page.getByRole('button', { name: 'Whole screen' })).toHaveAttribute('aria-pressed', 'true')
    const whole = await picture()
    expect(whole.readUInt32BE(16)).toBe(640)
    expect(whole.readUInt32BE(20)).toBe((await page.locator('.automata-shell .layer').boundingBox())!.height)
    const counter = page.locator('.fps')
    await expect(counter).toBeVisible()
    await counter.evaluate((node) => (node.style.visibility = 'hidden'))
    expect((await picture()).equals(whole)).toBe(false)
    const choice = page.getByRole('button', { name: 'Game only' })
    await choice.click()
    const bare = await picture()
    expect([bare.readUInt32BE(16), bare.readUInt32BE(20)]).toEqual([640, 360])
    await page.setViewportSize({ width: 1280, height: 840 })
    await start()
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => window['__automata'].view().scale)).toBe(2)
    const grown = await picture()
    expect([grown.readUInt32BE(16), grown.readUInt32BE(20)]).toEqual([1280, 720])
  } finally {
    await copy.close()
  }
})
