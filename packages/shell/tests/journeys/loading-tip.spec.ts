// Step 9 criterion 10 (row 9-t, board 3): the loading screen shows one tip under the bar, from the game's own words in
// the player's language, once the page file is read; a tip adds no wait, and a game with no tips looks as it did.
import type { Page } from '@playwright/test'
import { changeFile, answerStartup, expect, framed, screenIs, test } from '../lib/fixture.ts'
import { builtWithSix, closeSix, shellWords } from '../lib/six-languages.ts'

const english = ['Stars near the edges are worth the trip.', 'You can pause any time.']
const spanish = ['Las estrellas cerca de los bordes valen el viaje.', 'Puedes pausar cuando quieras.']
const japanese = /^(端の近くのスターは取りに行く価値があります。|いつでも一時停止できます。)$/

/** A stage image always loads, even on a browser without Web Audio, where sounds can be skipped. */
async function holdPicture(page: Page): Promise<() => void> {
  const { promise: held, resolve: letGo } = Promise.withResolvers<void>()
  const pixel = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    return canvas.toDataURL().split(',')[1]!
  })
  await page.route('**/automata.json', async (route) => {
    const response = await route.fetch()
    const list = await response.json()
    list.assets.push({ id: 'player', path: 'player.png', kind: 'image' })
    await route.fulfill({ json: list })
  })
  await page.route('**/player.png', async (route) => {
    await held
    await route.fulfill({ contentType: 'image/png', body: Buffer.from(pixel, 'base64') })
  })
  return letGo
}

test("slow files: one of the game's tips shows under the bar, then the menu comes as soon as the files are in", async ({
  page,
  served,
}) => {
  const copy = await framed(served.built, { loadingTips: ['tipEdges', 'tipPause'] }, { start: 'own' })
  const letGo = await holdPicture(page)
  await page.goto(copy.url)
  const bar = page.getByRole('progressbar')
  await expect(bar).toBeVisible()
  const tip = page.locator('.automata-loading .tip')
  await expect(tip).toBeVisible()
  expect(english).toContain((await tip.textContent())?.trim())
  // Under the bar, and whole: its words are not cut.
  const [barBox, tipBox] = [await bar.boundingBox(), await tip.boundingBox()]
  expect(tipBox?.y ?? 0).toBeGreaterThan((barBox?.y ?? 0) + (barBox?.height ?? 0))
  expect(await tip.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)).toBe(true)
  letGo()
  await page.waitForFunction(() => window['__automata']?.ready === true)
  await answerStartup(page)
  await screenIs(page, 'menu')
  await expect(bar).toBeHidden()
  await copy.close()
})

test("the tip is in the player's language", async ({ browser, served }) => {
  const context = await browser.newContext({ locale: 'es-ES' })
  const page = await context.newPage()
  const copy = await framed(served.built, { loadingTips: ['tipEdges', 'tipPause'] }, { start: 'own' })
  const letGo = await holdPicture(page)
  await page.goto(copy.url)
  const tip = page.locator('.automata-loading .tip')
  await expect(tip).toBeVisible()
  expect(spanish).toContain((await tip.textContent())?.trim())
  letGo()
  await context.close()
  await copy.close()
})

test('a game that lists no tips shows the bar alone, as before', async ({ page, served }) => {
  const copy = await framed(served.built, {}, { start: 'own' })
  const letGo = await holdPicture(page)
  await page.goto(copy.url)
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(page.locator('.automata-loading .tip')).toHaveCount(0)
  letGo()
  await copy.close()
})

// Design round I1: a language whose words come in a later file (Japanese, Chinese, Korean) still gets its own word for
// "Loading" once those words are in, and the tip the player is reading stays the same one.
test('a Japanese player: "Loading" and the tip turn Japanese once the words are in', async ({ page }) => {
  const copy = await framed((await builtWithSix()).built, { loadingTips: ['tipEdges', 'tipPause'] }, { start: 'own' })
  await page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), {
    language: 'ja',
    languagePicked: true,
  })
  const letGo = await holdPicture(page)
  await page.goto(copy.url)
  await expect(page.locator('.automata-loading p').first()).toHaveText(shellWords('ja')['loading'] ?? 'loading')
  await expect(page.locator('.automata-loading .tip')).toHaveText(japanese)
  letGo()
  await copy.close()
})
test.afterAll(closeSix)

// Critic A, I2 and I3: "Loading" speaks the player's language, as the tip does, and Bigger text grows both.
test('a Spanish player at the biggest text, on an English device: the whole screen is Spanish and bigger', async ({
  page,
  served,
}) => {
  const copy = await framed(served.built, { loadingTips: ['tipEdges', 'tipPause'] }, { start: 'own' })
  const sizes: number[] = []
  for (const textSize of [0, 2]) {
    // oxlint-disable no-await-in-loop -- Normal text, then the biggest, on a fresh page each
    await page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), {
      language: 'es',
      textSize,
    })
    const letGo = await holdPicture(page)
    await page.goto(copy.url)
    const tip = page.locator('.automata-loading .tip')
    await expect(tip).toBeVisible()
    expect(spanish).toContain((await tip.textContent())?.trim())
    await expect(page.locator('.automata-loading p').first()).toHaveText('Cargando')
    sizes.push(await tip.evaluate((e) => Number.parseFloat(getComputedStyle(e).fontSize)))
    expect(await tip.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)).toBe(true)
    letGo()
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    // oxlint-enable no-await-in-loop
  }
  expect(sizes[1]).toBeGreaterThan(sizes[0] ?? 0)
  await copy.close()
})

for (const late of [false, true])
  test('B54 B55: loading art is optional behind the tip, late ' + late, async ({ page, served }) => {
    const copy = await framed(
      served.built,
      { loadingTips: ['tipPause'], loadingArt: { picture: 'town' } },
      { start: 'own' },
    )
    changeFile(copy.dir, 'automata.json', (file) => ({
      ...file,
      assets: [...(file['assets'] as unknown[]), { id: 'town', path: 'town.svg', kind: 'image' }],
    }))
    const release = await holdPicture(page)
    const picture = Promise.withResolvers<void>()
    await page.route('**/town.svg', async (route) => {
      if (late) await picture.promise
      await route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="white"/></svg>',
      })
    })
    try {
      await page.goto(copy.url, { waitUntil: 'domcontentloaded' })
      const art = page.locator('.automata-loading img')
      await expect(page.locator('.loading .tip')).toBeVisible()
      await expect(art).toHaveCSS('opacity', late ? '0' : '1')
      const band = page.locator('.loading')
      await expect(band).toHaveCSS('padding', '12px 16px')
      expect(
        await band.evaluate((node) => {
          const rect = node.getBoundingClientRect(),
            parent = node.parentElement!.getBoundingClientRect()
          return Math.abs(parent.bottom - rect.bottom) < 1 && Math.abs(rect.width - parent.width) < 1
        }),
      ).toBe(true)
      await expect(page.locator('.loading')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
      await expect(page.locator('.tip')).toHaveCSS('color', 'rgb(255, 255, 255)')
      release()
      await expect(page.locator('.automata-loading')).toHaveCount(0)
    } finally {
      picture.resolve()
      release()
      await copy.close()
    }
  })

test('B54: a 150 ms load never shows words or waits for a stalled picture', async ({ page, served }) => {
  const copy = await framed(served.built, { loadingArt: { picture: 'town' } }, { start: 'own' })
  changeFile(copy.dir, 'automata.json', (file) => ({
    ...file,
    assets: [...(file['assets'] as unknown[]), { id: 'town', path: 'town.svg', kind: 'image' }],
  }))
  await page.clock.install()
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
  const release = await holdPicture(page)
  const picture = Promise.withResolvers<void>()
  await page.route('**/town.svg', async (route) => {
    await picture.promise
    await route.abort()
  })
  try {
    await page.goto(copy.url, { waitUntil: 'domcontentloaded' })
    const art = page.locator('.automata-loading img')
    await expect(art).toHaveCount(1)
    await expect(page.locator('canvas').first()).toBeAttached()
    await page.clock.runFor(150)
    await expect(art).toHaveCSS('opacity', '0')
    await expect(page.locator('.loading')).toHaveCount(0)
    const start = await page.evaluate(() => performance.now())
    release()
    // GPU work runs in real time. Let it settle between clock advances, within the same 50 ms of page time.
    await expect
      .poll(
        async () => {
          const elapsed = (await page.evaluate(() => performance.now())) - start
          if (elapsed < 50) await page.clock.runFor(2)
          return page.locator('.automata-loading').count()
        },
        { intervals: [50] },
      )
      .toBe(0)
    await expect(page.locator('.automata-loading')).toHaveCount(0)
    expect((await page.evaluate(() => performance.now())) - start).toBeLessThanOrEqual(50)
  } finally {
    release()
    picture.resolve()
    await copy.close()
  }
})
