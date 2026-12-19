// The top bar and "Click to try": a game shown on a web page (an example on the site) can ask, in its `page` file, for
// a bar with its name, Full screen, Mute and a link to its code, and to wait, its first frame dimmed, until a press.
import type { Page } from '@playwright/test'
import { answerStartup, changeFile, expect, frames, framed, padPress, padStandIn, test } from '../lib/fixture.ts'

const source = 'https://github.com/AutomataFramework/AutomataFrameworkExamples/tree/main/examples/core/open-a-window'

const ticks = (page: Page): Promise<number> => page.evaluate(() => window['__automata'].stats().ticks)
const waiting = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window['__automata'] as unknown as { waiting: boolean }).waiting)

async function firstFrame(page: Page, url: string): Promise<void> {
  await page.goto(url)
  await page.waitForFunction(() => window['__automata']?.ready === true, undefined, { timeout: 20_000 })
}

test('the bar shows the name, Full screen, Mute and the code link; the game waits, dimmed, until Click to try', async ({
  page,
  served,
}, info) => {
  const copy = await framed(served.built, { topBar: { source }, pressToStart: true })
  try {
    await firstFrame(page, copy.url)
    const bar = page.getByRole('banner').filter({ hasText: 'Test Game' })
    await expect(bar).toBeVisible()
    await expect(bar.getByText('Test Game', { exact: true })).toBeVisible()
    await expect(bar.getByRole('button', { name: 'Mute' })).toBeVisible()
    const code = bar.getByRole('link', { name: 'See the code' })
    await expect(code).toHaveAttribute('href', source)
    await expect(code).toHaveAttribute('target', '_blank')
    // Safari on an iPad and iPhone has no full screen for a page part: the button is only where it works.
    if (info.project.name === 'computer') await expect(bar.getByRole('button', { name: 'Full screen' })).toBeVisible()

    // The bar sits above the game, never over it.
    const barBox = await bar.boundingBox()
    const canvasBox = await page.locator('canvas').boundingBox()
    expect(barBox && canvasBox && canvasBox.y >= barBox.y + barBox.height - 1).toBe(true)

    // Until the press, the first frame stays still under a dim cover.
    const start = page.getByRole('button', { name: /^(Click|Tap) to try$/ })
    await expect(start).toBeVisible()
    expect(await waiting(page)).toBe(true)
    const before = await ticks(page)
    await frames(page, 30)
    expect(await ticks(page)).toBe(before)
    expect(await page.evaluate(() => window['__automata'].started)).toBe(false)

    await start.click()
    await expect(start).toHaveCount(0)
    expect(await waiting(page)).toBe(false)
    await answerStartup(page)
    await page.waitForFunction((was) => window['__automata'].stats().ticks > was + 30, before)
    await expect(bar).toBeVisible()
  } finally {
    await copy.close()
  }
})

test('Enter on Click to try starts it, with no mouse', async ({ page, served }, info) => {
  test.skip(info.project.name !== 'computer', 'keys are a computer journey')
  const copy = await framed(served.built, { topBar: { source }, pressToStart: true })
  try {
    await firstFrame(page, copy.url)
    const start = page.getByRole('button', { name: 'Click to try' })
    await expect(start).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(start).toHaveCount(0)
    await answerStartup(page)
    expect(await ticks(page)).toBeGreaterThan(0)
  } finally {
    await copy.close()
  }
})

test("Mute in the bar is the game's own Mute all sound: both show it, and the sound goes quiet", async ({
  page,
  served,
}) => {
  const copy = await framed(served.built, { topBar: { source }, pressToStart: true })
  try {
    await firstFrame(page, copy.url)
    await page.getByRole('button', { name: /^(Click|Tap) to try$/ }).click()
    await answerStartup(page)
    const mute = page.getByRole('banner').filter({ hasText: 'Test Game' }).getByRole('button', { name: 'Mute' })
    await expect(mute).toHaveAttribute('aria-pressed', 'false')
    await mute.click()
    await expect(mute).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => window['__automata'].gain('master'))).toBe(0)
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('automata:test-game:settings') ?? '{}'))
    expect(kept.mute).toBe(true)

    // Turned back on from the Sound screen, the bar follows.
    await page.evaluate(() => window['__automata'].send('pause'))
    await page.evaluate(() => window['__automata'].send('settings'))
    await page.evaluate(() => window['__automata'].send('sound'))
    await page.getByRole('switch', { name: /Mute all sound/ }).click()
    await expect(mute).toHaveAttribute('aria-pressed', 'false')
    expect(await page.evaluate(() => window['__automata'].gain('master'))).toBeGreaterThan(0)
  } finally {
    await copy.close()
  }
})

test('Full screen in the bar takes the bar and the game full screen, and back', async ({ page, served }, info) => {
  test.skip(info.project.name !== 'computer', 'full screen for a page part is a computer browser journey')
  const copy = await framed(served.built, { topBar: { source }, pressToStart: true })
  try {
    await firstFrame(page, copy.url)
    const bar = page.getByRole('banner').filter({ hasText: 'Test Game' })
    await bar.getByRole('button', { name: 'Full screen' }).click()
    await page.waitForFunction(() => document.fullscreenElement !== null)
    await expect(bar.getByRole('button', { name: 'Leave full screen' })).toBeVisible()
    await bar.getByRole('button', { name: 'Leave full screen' }).click()
    await page.waitForFunction(() => document.fullscreenElement === null)
    await expect(bar.getByRole('button', { name: 'Full screen' })).toBeVisible()
  } finally {
    await copy.close()
  }
})

test('a game that asks for neither has no bar and no cover, and plays at once', async ({ page, served }) => {
  const copy = await framed(served.built, {})
  try {
    await firstFrame(page, copy.url)
    await answerStartup(page)
    await expect(page.getByRole('banner').filter({ hasText: 'Test Game' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^(Click|Tap) to try$/ })).toHaveCount(0)
    expect(await waiting(page)).toBe(false)
    await page.waitForFunction(() => window['__automata'].stats().ticks > 30)
  } finally {
    await copy.close()
  }
})

test('a page file with a bar whose code link is not a web address is named, with its fix', async ({ page, served }) => {
  const copy = await framed(served.built, { topBar: { source: 'examples/open-a-window' } })
  try {
    await page.goto(copy.url)
    await expect(page.getByRole('alert')).toContainText('config/page.json')
  } finally {
    await copy.close()
  }
})

test('on a phone held upright, nothing is asked under the cover: "Turn your screen sideways" comes after the tap', async ({
  page,
  served,
}, info) => {
  test.skip(info.project.name !== 'small-phone', 'the turn-sideways card is a phone held upright')
  const copy = await framed(served.built, { topBar: { source }, pressToStart: true })
  // Step 10c: only a game that does not grow taller asks to be turned; the test game grows both ways.
  changeFile(copy.dir, 'automata.json', (list) => ({ ...list, grows: 'wider' }))
  try {
    await firstFrame(page, copy.url)
    const turn = page.getByRole('dialog', { name: 'Turn your screen sideways' })
    const start = page.getByRole('button', { name: 'Tap to try' })
    await expect(start).toBeVisible()
    await expect(start).toBeFocused()
    await frames(page, 10)
    await expect(turn).toHaveCount(0)
    await start.tap()
    await expect(turn).toBeVisible()
  } finally {
    await copy.close()
  }
})

test('a click on Mute or Full screen leaves no focus there, so Space plays the game and changes neither', async ({
  page,
  served,
}, info) => {
  test.skip(info.project.name !== 'computer', 'keys after a click are a computer journey')
  const copy = await framed(served.built, { topBar: { source }, pressToStart: true })
  try {
    await firstFrame(page, copy.url)
    await page.getByRole('button', { name: 'Click to try' }).click()
    await answerStartup(page)
    const bar = page.getByRole('banner').filter({ hasText: 'Test Game' })
    const mute = bar.getByRole('button', { name: 'Mute' })
    await mute.click()
    await expect(mute).toHaveAttribute('aria-pressed', 'true')
    await expect(mute).not.toBeFocused()
    await page.keyboard.press('Space')
    await frames(page, 5)
    await expect(mute).toHaveAttribute('aria-pressed', 'true')
    await bar.getByRole('button', { name: 'Full screen' }).click()
    await page.waitForFunction(() => document.fullscreenElement !== null)
    await page.keyboard.press('Space')
    await frames(page, 5)
    expect(await page.evaluate(() => document.fullscreenElement !== null)).toBe(true)
    // Tab still reaches the bar's buttons.
    await page.keyboard.press('Shift+Tab')
    expect(await page.evaluate(() => document.activeElement?.closest('header') !== null)).toBe(true)
  } finally {
    await copy.close()
  }
})

test('a pad alone presses Click to try: any button, counted once it is let go', async ({ page, served }, info) => {
  test.skip(info.project.name !== 'computer', 'one profile is enough for the pad')
  const copy = await framed(served.built, { topBar: { source }, pressToStart: true })
  try {
    await padStandIn(page)
    await firstFrame(page, copy.url)
    expect(await waiting(page)).toBe(true)
    await padPress(page, 0)
    await page.waitForFunction(() => (window['__automata'] as unknown as { waiting: boolean }).waiting === false)
    await expect(page.getByRole('button', { name: 'Click to try' })).toHaveCount(0)
    await answerStartup(page)
    await page.waitForFunction(() => window['__automata'].stats().ticks > 30)
  } finally {
    await copy.close()
  }
})

for (const title of ['Music and sounds', 'The page around the game']) {
  test(`on a narrow page (310 px) the name "${title}" shows whole: it may wrap at a space, never cut`, async ({
    page,
    served,
  }) => {
    const copy = await framed(served.built, { topBar: { source } })
    try {
      changeFile(copy.dir, 'automata.json', (list) => ({ ...list, name: title }))
      await page.setViewportSize({ width: 310, height: 560 })
      await firstFrame(page, copy.url + '?plainName')
      const name = page.getByRole('banner').getByRole('heading', { name: title })
      await expect(name).toBeVisible()
      const shown = await name.evaluate((heading) => {
        const text = heading.firstChild as Text
        const range = document.createRange()
        const lines: number[] = []
        let at = 0
        for (const word of (text.textContent ?? '').split(' ')) {
          range.setStart(text, at)
          range.setEnd(text, at + word.length)
          lines.push(new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size)
          at += word.length + 1
        }
        const box = heading.getBoundingClientRect()
        const bar = (heading.closest('header') as HTMLElement).getBoundingClientRect()
        return {
          clipped: heading.scrollWidth > heading.clientWidth || heading.scrollHeight > heading.clientHeight,
          lines,
          inside: box.top >= bar.top && box.bottom <= bar.bottom,
          height: Math.round(box.height),
          lineHeight: Number.parseFloat(getComputedStyle(heading).lineHeight),
        }
      })
      expect(shown.clipped).toBe(false)
      expect(shown.lines).toEqual(title.split(' ').map(() => 1))
      expect(shown.inside).toBe(true)
      expect(shown.height).toBeLessThanOrEqual(Math.ceil(shown.lineHeight * 2))
    } finally {
      await copy.close()
    }
  })
}

test('the top bar uses the Spanish game name', async ({ page, served }) => {
  const copy = await framed(served.built, { topBar: {} })
  try {
    await page.addInitScript(() =>
      localStorage.setItem('automata:test-game:settings', JSON.stringify({ languagePicked: true, language: 'es' })),
    )
    await firstFrame(page, copy.url)
    await expect(page.locator('.automata-top-bar h1')).toHaveText('Juego de prueba')
  } finally {
    await copy.close()
  }
})
