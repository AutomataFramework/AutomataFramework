import type { Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { changeFile, expect, open, ownCopy, screenIs, test } from '../lib/fixture.ts'
import { setRoundSeconds } from '../lib/test-game.ts'
import { compare } from '../lib/film-pixels.ts'
const png = (bytes: Buffer) => 'data:image/png;base64,' + bytes.toString('base64')
test.use({ deviceScaleFactor: 1, hasTouch: false, isMobile: false })

async function pauseOnFlash(page: Page) {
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
}

test('a saved sign keeps its fades, dismiss icon and countdown above both hit effects', async ({ page, shortGame }) => {
  await page.setViewportSize({ width: 640, height: 480 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'automata:test-game:settings',
      JSON.stringify({
        language: 'en',
        languagePicked: true,
        flashSeen: true,
        gpuNoted: true,
        hitFlash: true,
        contrast: 0,
      }),
    ),
  )
  await page.clock.install()
  await open(page, shortGame, '?repeat&feedback')
  await page.evaluate(() => {
    window['__automata'].send('skip')
    window['__automata'].send('new-game')
  })
  await screenIs(page, 'lose')
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  await pauseOnFlash(page)
  await page.clock.runFor(700)
  await expect(page.locator('.hit-flash')).toBeVisible()
  await expect(page.locator('.hit-dark')).toBeVisible()
  const caption = page.locator('[data-part=caption]')
  await expect(caption).toBeVisible()
  // White behind the translucent strip makes both the fade and any overpaint by hit effects measurable.
  await page.locator('[data-part=hud]').evaluate((node) => (node.style.backgroundColor = 'white'))
  async function sample() {
    const download = page.waitForEvent('download')
    await page.locator('.film-buttons button').last().dispatchEvent('click')
    const source = png(readFileSync(await (await download).path()))
    return caption.evaluate(async (node, url) => {
      const image = new Image()
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const pen = canvas.getContext('2d', { willReadFrequently: true })!
      pen.drawImage(image, 0, 0)
      const frame = node.closest('.layer')!.getBoundingClientRect()
      const red = (x: number, y: number) =>
        pen.getImageData(
          ((x - frame.x) * image.width) / frame.width,
          ((y - frame.y) * image.height) / frame.height,
          1,
          1,
        ).data[0]!
      function centre(selector: string) {
        const box = node.querySelector(selector)!.getBoundingClientRect()
        return red(box.x + box.width / 2, box.y + box.height / 2)
      }
      const { left, right, top, height } = node.getBoundingClientRect()
      const middle = top + height / 2
      return {
        hud: [red(2, 150), red(320, 150)],
        fades: [red(left + 8, middle), red(right - 8, middle)],
        backing: red(left + 19, top + height - 10),
        dismiss: centre('svg:last-of-type'),
        countdown: centre('i > b'),
        frame: [left + 1, left + 3, right - 3, right + 1].map((x) => red(Math.round(x), middle)),
        vertical: [red(left + 10, top + 6), red(left + 10, top + height - 6)],
      }
    }, source)
  }
  const base = await sample()
  expect(base.hud).toEqual([255, 255])
  expect(base.backing).toBeCloseTo(97, -1)
  for (const fade of base.fades) {
    expect(fade).toBeGreaterThan(145)
    expect(fade).toBeLessThan(205)
  }
  expect(base.dismiss).toBeGreaterThan(150)
  expect(base.countdown).toBeGreaterThan(165)
  await page.locator('.automata-shell').evaluate((node) => (node.dataset.theme = 'retro'))
  const retro = await sample()
  expect(retro.frame).toEqual([244, 75, 5, 0])
  expect(retro.vertical[0]!).toBeGreaterThan(retro.vertical[1]!)
})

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
        { type: 'text', as: 'words', shows: 'game.goal', label: 'goal', icon: 'flag', where: 'bottom-left' },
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
    await open(page, copy.url, '?feedback&film&task=baker')
    await page.evaluate(() => {
      window['__automata'].send('skip')
      window['__automata'].send('new-game')
    })
    await screenIs(page, 'lose')
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    await pauseOnFlash(page)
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
    await page.locator('.hud .sr-only').evaluateAll((labels) => {
      for (const label of labels) label.textContent = 'HIDDEN SENTINEL'
    })
    expect((await picture()).equals(saved)).toBe(true)
    expect(await state()).toEqual(before)
    await page.addStyleTag({ content: '[data-film="out"]{visibility:hidden!important}' })
    const clip = await page.locator('.automata-shell .layer').boundingBox()
    const caption = (await page.locator('.caption').boundingBox())!
    expect(caption.y + caption.height).toBeLessThan((await page.locator('.signpost').boundingBox())!.y)
    const screenshot = await page.screenshot({ clip: clip! })
    writeFileSync(testInfo.outputPath('browser.png'), screenshot)
    writeFileSync(testInfo.outputPath('saved.png'), saved)
    const { flagDifference, timerDifference, fraction, strong, parts } = await page.evaluate(compare, {
      paint: png(saved),
      browser: png(screenshot),
    })
    await expect(page.locator('.words-chip')).toHaveText('Ayuda al panadero')
    expect(flagDifference).toBeLessThan(0.1)
    expect(timerDifference).toBeLessThan(0.01)
    expect(parts).toHaveLength(8)
    for (const part of parts) expect(part.delta, part.name).toBeLessThanOrEqual(2)
    expect(strong).toBeLessThan(0.0025)
    expect(fraction).toBeLessThan(browserName === 'webkit' ? 0.0092 : 0.0081)
    const japanese = '山の向こうに見える橋を渡って森の奥まで進みましょう'.repeat(3)
    const painted = await page.evaluateHandle((message) => {
      const sign = document.querySelector('.signpost > span')!
      sign.textContent = message
      const lines: { words: string; y: number }[] = []
      const prototype = CanvasRenderingContext2D.prototype
      prototype.fillText = new Proxy(prototype.fillText, {
        apply(target, pen, args) {
          if (!pen.canvas.isConnected && message.includes(args[0])) lines.push({ words: args[0], y: args[2] })
          return Reflect.apply(target, pen, args)
        },
      })
      return lines
    }, japanese)
    await picture()
    const lines = await painted.jsonValue()
    expect(lines.map((line) => line.words).join('')).toBe(japanese)
    expect(lines.length).toBeGreaterThan(1)
    expect(new Set(lines.map((line) => line.y)).size).toBe(lines.length)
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
        { type: 'text', as: 'words', shows: 'game.goal', label: 'goal', where: 'bottom-left' },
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
    await open(page, copy.url, '?feedback&film&task=changing')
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
        goal: string | null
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
              goal: document.querySelector('.words-chip b')?.textContent ?? null,
              seconds: document.querySelector('.hud .text b')!.textContent!,
              caption: !!document.querySelector('.caption'),
              temporary: !!document.querySelector('.temporary'),
              sign: !!document.querySelector('.signpost'),
              silent:
                !!document.querySelector('.hud[aria-hidden=true]') &&
                document.querySelector('.bottom-left [role=status]')?.textContent === '' &&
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
    expect(frames[0]?.goal).toBeNull()
    expect(frames[45]?.goal).toBe('Buy bread')
    expect(frames[100]?.goal).toBe('Help the baker')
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

test('G37, G39: a live hit leaves no trace on the next film, and Stop restores the earlier sign and death', async ({
  page,
  served,
}) => {
  test.setTimeout(120000)
  const copy = await ownCopy(served.built)
  try {
    setRoundSeconds(copy.dir, 3)
    await page.setViewportSize({ width: 640, height: 480 })
    await page.addInitScript(() =>
      localStorage.setItem(
        'automata:test-game:settings',
        JSON.stringify({
          language: 'en',
          languagePicked: true,
          flashSeen: true,
          gpuNoted: true,
          captions: true,
          hitFlash: true,
          motion: 0,
        }),
      ),
    )
    await open(page, copy.url, '?repeat&feedback&fallback')
    await page.evaluate(() => {
      window['__automata'].send('skip')
      window['__automata'].send('new-game')
    })
    await screenIs(page, 'lose')
    const first = page.waitForEvent('download')
    const results = await page.evaluateHandle(() => {
      const game = window as unknown as {
        ownEvents: { on(name: string, fn: (items: { type: string }[]) => void): void }
      }
      const result = { frames: [] as string[], moving: [] as boolean[], live: false, clean: false, stopped: false }
      let started = false
      game.ownEvents.on('feedback', (items) => {
        if (started || !items.some((item) => item.type === 'shake')) return
        started = true
        const hit = performance.now()
        queueMicrotask(() => {
          document.querySelector<HTMLButtonElement>('.replay-bar .play')!.click()
          requestAnimationFrame(() => {
            result.live =
              performance.now() - hit < 300 &&
              !!document.querySelector('.caption') &&
              !!document.querySelector('.hit-flash') &&
              !!document.querySelector('canvas')!.style.translate
            document.querySelector<HTMLButtonElement>('.film-video')!.click()
          })
        })
      })
      const prototype = CanvasRenderingContext2D.prototype
      // The full frame fill starts the next tick. Read the previous finished canvas before it is overwritten.
      prototype.fillRect = new Proxy(prototype.fillRect, {
        apply(target, pen, args) {
          if (
            !pen.canvas.isConnected &&
            args[2] === pen.canvas.width &&
            args[3] === pen.canvas.height &&
            document.querySelector('.filming')
          ) {
            const tick = window['__automata'].state().tick
            if (tick === 1)
              result.clean =
                !document.querySelector('.caption,.hit-flash,.hit-dark,.signpost') &&
                !document.querySelector('canvas')!.style.translate
            if (tick === 32) result.moving.push(!!document.querySelector('canvas')!.style.translate)
            if ([2, 33, 100].includes(tick)) result.frames.push(pen.canvas.toDataURL())
            if (tick === 100 && result.frames.length === 9) {
              result.stopped = document.querySelector('.signpost')?.textContent?.includes('first') === false
              document.querySelector<HTMLButtonElement>('.film-bar .stop')!.click()
            }
          }
          return Reflect.apply(target, pen, args)
        },
      })
      window['__automata'].send('watch-replay')
      return result
    })
    await first
    await expect(page.locator('.signpost')).toContainText('first')
    const dark = page.locator('.hit-dark')
    await expect(dark).toBeVisible()
    const opacity = await dark.evaluate((node) => node.style.opacity)
    const camera = page.locator('.film-video')
    const second = page.waitForEvent('download')
    await camera.click()
    await second
    const saved = await results.jsonValue()
    expect(saved.live).toBe(true)
    expect(saved.clean).toBe(true)
    expect(saved.moving).toEqual([true, true])
    expect(saved.frames).toHaveLength(6)
    expect(saved.frames.slice(0, 3)).toEqual(saved.frames.slice(3))
    await camera.click()
    await expect(page.locator('.film-bar')).toBeVisible()
    await expect(page.locator('.film-bar')).toHaveCount(0, { timeout: 30000 })
    expect(await results.evaluate((value) => value.stopped)).toBe(true)
    await expect(page.locator('.signpost')).toContainText('first')
    await expect(dark).toHaveCSS('opacity', opacity)
  } finally {
    await copy.close()
  }
})

test('H18 H19 H20: two videos paint the same HUD on every tick and restore the replay', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  try {
    setRoundSeconds(copy.dir, 1)
    const bar = { type: 'bar', shows: 'game.health', of: 100, label: 'stars' }
    changeFile(copy.dir, 'screens/hud.json', (file) => ({
      ...file,
      items: [
        { ...bar, where: 'top-left', show: { on: ['hit'] } },
        { ...bar, where: 'top', show: { when: ['combat'], for: 0.5 } },
      ],
    }))
    await page.setViewportSize({ width: 640, height: 480 })
    await open(page, copy.url, '?feedback&hud-film')
    await page.evaluate(() => {
      window['__automata'].send('skip')
      window['__automata'].send('new-game')
    })
    await screenIs(page, 'lose')
    await page.evaluate(() => {
      const game = window as unknown as {
        ownEvents: { on(name: string, fn: (items: { type: string; name?: string }[]) => void): void }
      }
      game.ownEvents.on('feedback', (items) => {
        if (!document.querySelector('.filming') && items.some((item) => item.type === 'hud' && item.name === 'hit'))
          queueMicrotask(() => document.querySelector<HTMLButtonElement>('.replay-bar .play')!.click())
      })
      window['__automata'].send('watch-replay')
    })
    const bars = page.getByRole('meter')
    const opacity = () => bars.evaluateAll((nodes) => nodes.map((node) => Number(getComputedStyle(node).opacity)))
    await expect.poll(async () => (await opacity())[0]).toBeGreaterThan(0)
    const before = await opacity()
    expect(before[1]).toBe(1)
    const records = await page.evaluateHandle(() => {
      const frames: { tick: number; shares: number[]; pixels: string }[] = []
      const strip = document.createElement('canvas')
      const crop = strip.getContext('2d')!
      const prototype = CanvasRenderingContext2D.prototype
      prototype.drawImage = new Proxy(prototype.drawImage, {
        apply(target, pen, args) {
          if (
            args[0] === document.querySelector('canvas[style*="touch-action"]') &&
            !pen.canvas.isConnected &&
            pen !== crop &&
            document.querySelector('.filming')
          ) {
            // The HUD is painted synchronously after the stage, before the encoder takes the frame.
            queueMicrotask(() => {
              strip.width = pen.canvas.width
              strip.height = Math.ceil(pen.canvas.height / 3)
              crop.drawImage(pen.canvas, 0, 0)
              const shares = [...document.querySelectorAll('[role=meter]')].map((node) =>
                Number(getComputedStyle(node).opacity),
              )
              frames.push({ tick: window['__automata'].state().tick, shares, pixels: strip.toDataURL() })
            })
          }
          return Reflect.apply(target, pen, args)
        },
      })
      return frames
    })
    const save = async () => {
      const download = page.waitForEvent('download')
      await page.locator('.film-video').click()
      await download
      await expect(page.locator('.film-bar')).toHaveCount(0)
      expect(await opacity()).toEqual(before)
    }
    await save()
    await save()
    const frames = await records.jsonValue()
    expect(frames).toHaveLength(120)
    expect(frames.slice(0, 60).map((frame) => frame.tick)).toEqual(Array.from({ length: 60 }, (_, index) => index + 1))
    expect(frames.slice(0, 29).every(({ shares }) => shares[0] === 0 && shares[1]! > 0)).toBe(true)
    expect(frames[29]!.shares[0]).toBeGreaterThan(0)
    expect(frames[59]!.shares).toEqual([1, 0])
    for (const [index, frame] of frames.slice(60).entries()) expect(frame).toEqual(frames[index])
  } finally {
    await copy.close()
  }
})
