import { localGame } from '../lib/local-game.ts'
import { startRoomServer } from '../../../rooms/src/index.ts'
import { levels, plusGame } from '../lib/difficulty.ts'
import { painted } from '../lib/select-contrast.ts'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import {
  changeFile,
  expect,
  framed,
  frames,
  open,
  padPress,
  players,
  padStandIn,
  pressBy,
  screenIs,
  test,
  walkTo,
} from '../lib/fixture.ts'
import { keep, send, settingsKey, settled } from '../lib/notice-page.ts'
import { builtWithSix, closeSix, six, shellWords } from '../lib/six-languages.ts'
test.afterAll(closeSix)
const large = { textSize: 2, contrast: 2, readableFont: true, flashSeen: true, gpuNoted: true }
async function shots(page: Page, language: string, name: string) {
  const output = process.env.W3_IMAGES
  if (!output) return
  const initial = page.viewportSize()!
  for (const [width, height] of [
    [360, 640],
    [1280, 720],
    [640, 183],
    [640, 212],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- resize one live screen in order
    await test.step(name + ' ' + width + 'x' + height, async () => {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => document.fonts.ready.then(() => true))
      await settled(page)
      if (name === 'couch') {
        await page.locator('.colour').evaluate((element) => element.scrollIntoView({ block: 'start' }))
        await frames(page, 5)
        await page.screenshot({ path: join(output, language + '-colour-' + width + 'x' + height + '.png') })
      }
      if (name === 'controls' || name === 'couch')
        await page.locator('.tap').evaluate((el) => el.scrollIntoView({ block: 'center' }))
      if (name === 'difficulty' || name === 'online')
        await page.locator('[role=radio][aria-checked=true]').evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await frames(page, 5)
      await page.screenshot({ path: join(output, language + '-' + name + '-' + width + 'x' + height + '.png') })
    })
  }
  await page.setViewportSize(initial)
}
const state = (page: Page) => page.evaluate(() => window['__automata'].state().game)
async function playing(page: Page) {
  await send(page, 'pause')
  await send(page, 'settings')
  await send(page, 'accessibility')
  await screenIs(page, 'accessibility')
}
for (const language of ['en', 'es']) {
  test('C66 C68 C87 remembered difficulty and individual switches ' + language, async ({ page, served }, info) => {
    const copy = await framed(served.built, {}, language === 'en' ? {} : { start: 'own' })
    try {
      levels(copy.dir)
      await keep(page, { ...large, language, difficulty: 'hard' })
      await padStandIn(page)
      await open(page, copy.url, '?levels')
      if (language === 'es') {
        await send(page, 'skip')
        await send(page, 'new-game')
      }
      await screenIs(page, 'play')
      await expect.poll(() => state(page)).toMatchObject({ changed: 1, level: 'hard' })
      await playing(page)
      const rows = page.getByRole('radio')
      await expect(rows.nth(2)).toBeChecked()
      await settled(page)
      const marks = await rows.locator('span.mark').evaluateAll((elements) =>
        elements.map((el) => {
          const mark = el as HTMLElement
          return [mark.offsetWidth, mark.offsetHeight, mark.nextElementSibling!.getBoundingClientRect().left]
        }),
      )
      expect(marks).toEqual(Array.from({ length: 3 }, () => [20, 20, marks[0]![2]]))
      await shots(page, language, 'difficulty')
      const tick = await page.evaluate(() => window['__automata'].state().tick)
      await pressBy(
        page,
        info.project.name === 'computer' ? 'keys' : info.project.name === 'tablet' ? 'pad' : 'touch',
        language === 'en' ? /Gentle/ : /Suave/,
      )
      await expect(rows.first()).toBeChecked()
      expect(await state(page)).toMatchObject({ changed: 2, level: 'gentle' })
      expect(await page.evaluate(() => window['__automata'].state().tick)).toBe(tick)
      await send(page, 'back')
      await send(page, 'controls')
      await page.keyboard.press('ArrowDown')
      await page.locator('[data-section=keys]').click()
      const tap = page.locator('.tap')
      await tap.click()
      await expect(tap).toBeChecked()
      await shots(page, language, 'controls')
      await page.locator('.item.switch').click()
      await expect(tap).not.toBeChecked()
    } finally {
      await copy.close()
    }
  })
}
for (const language of six) {
  test('C69 C70 C98 win, credits and marked saves ' + language, async ({ page }, info) => {
    const copy = await framed((await builtWithSix()).built, { turnSideways: false }, { start: 'own' })
    try {
      plusGame(copy.dir)
      await keep(page, { ...large, language })
      await open(page, copy.url, '?levels')
      await send(page, 'skip')
      const plus = page.getByRole('button', { name: shellWords(language).newGamePlus!, exact: true })
      await expect(plus).toHaveCount(0)
      await send(page, 'new-game')
      const finish = async () => {
        await screenIs(page, 'play')
        await walkTo(page, 130, 170)
        await screenIs(page, 'win')
        await page.evaluate(() => window['__automata'].feed(null))
        await send(page, 'credits')
        await screenIs(page, 'credits')
        if (language === 'en' && info.project.name === 'computer') {
          await page.keyboard.down('Enter')
          await screenIs(page, 'plus')
          await page.keyboard.up('Enter')
        } else await send(page, 'back')
        await screenIs(page, 'plus')
        await expect(plus).toBeVisible()
      }
      await finish()
      await shots(page, language, 'offer')
      await plus.click()
      await screenIs(page, 'play')
      expect(await state(page)).toMatchObject({ cycle: 1 })
      await send(page, 'pause')
      await send(page, 'save-slot-1')
      await send(page, 'resume')
      await finish()
      await send(page, 'main-menu')
      await expect(plus).toBeVisible()
      await shots(page, language, 'menu')
      await plus.click()
      await screenIs(page, 'play')
      expect(await state(page)).toMatchObject({ cycle: 2 })
      await send(page, 'pause')
      await send(page, 'load')
      await screenIs(page, 'saves')
      const cards = page.locator('.save')
      await expect(cards.first().locator('strong')).toContainText(
        shellWords(language).newGamePlusCount!.replace('{count}', '2'),
      )
      await expect(cards.nth(1).locator('strong')).toContainText(shellWords(language).newGamePlus!)
      await page.setViewportSize({ width: 640, height: 183 })
      await settled(page)
      await expect(page.locator('.save-dots [role=img]')).toBeVisible()
      await shots(page, language, 'saves')
      await frames(page, 5)
      expect(
        await cards.evaluateAll((buttons) =>
          buttons.every((button) => {
            const box = button.getBoundingClientRect()
            const words = button.querySelector('.words')!.getBoundingClientRect()
            return (
              words.left >= box.left && words.top >= box.top && words.right <= box.right && words.bottom <= box.bottom
            )
          }),
        ),
      ).toBe(true)
      await expect(cards.first()).toBeInViewport({ ratio: 1 })
      await expect(cards.nth(1)).not.toBeInViewport()
      await page.setViewportSize({ width: 640, height: 212 })
      await expect(page.locator('.save-dots')).toBeHidden()
      await page.setViewportSize({ width: 360, height: 640 })
      await settled(page)
      const name = cards.first().locator('.lbl')
      await name.evaluate((el) => {
        el.textContent = 'W'.repeat(48)
      })
      expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    } finally {
      await copy.close()
    }
  })
}

async function reopen(page: Page, game: { dir: string; url: string }, language: string) {
  levels(game.dir)
  changeFile(game.dir, 'config/page.json', (data) => ({ ...data, topBar: undefined, controlsBanner: false }))
  await page.evaluate(([key, settings]) => localStorage.setItem(key, JSON.stringify(settings)), [
    settingsKey,
    { ...large, language, languagePicked: true, difficulty: 'hard' },
  ] as const)
  await open(page, game.url, '?levels')
  await send(page, 'skip')
}
for (const language of ['en', 'es']) {
  test('C89 C87 C68 couch colour and player two tap ' + language, async ({ page }) => {
    const game = await localGame(page)
    try {
      await reopen(page, game, language)
      await send(page, 'new-game')
      await page.keyboard.press('f')
      await page.keyboard.press('Space')
      await page.keyboard.press('f')
      await screenIs(page, 'play')
      await expect.poll(() => state(page)).toMatchObject({ changed: 1, level: 'hard' })
      await send(page, 'pause')
      await send(page, 'settings')
      await send(page, 'controls')
      await page.locator('.heading').nth(1).click()
      const colour = page.locator('.colour')
      const swatch = colour.locator('svg')
      const before = await swatch.evaluate((el) => getComputedStyle(el).fill)
      await colour.click()
      await expect(swatch).not.toHaveCSS('fill', before)
      expect((await colour.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      await page.locator('.tap').click()
      await expect(page.locator('.tap')).toBeChecked()
      await shots(page, language, 'couch')
      await page.locator('.heading').first().click()
      await expect(page.locator('.tap')).not.toBeChecked()
    } finally {
      await game.close()
    }
  })
  test('C67 online rows explain the lock and ignore presses ' + language, async ({ page, browser }) => {
    const server = await startRoomServer({ port: 0 })
    const game = await localGame(page, 2, 'en', 0, 'http://127.0.0.1:' + server.port)
    const guest = await browser.newPage()
    try {
      await reopen(page, game, language)
      await keep(guest, { language: 'en', flashSeen: true })
      await open(guest, game.url, '?levels')
      await send(guest, 'skip')
      await send(page, 'multiplayer')
      await send(page, 'make-room')
      const code = page.locator('.room h1')
      await expect(code).toHaveText(/^[A-Z2-9]{4}$/)
      await send(guest, 'multiplayer')
      await send(guest, 'join-room')
      await guest.keyboard.type((await code.innerText()).trim())
      await expect(guest.locator('.room p')).toHaveText('0 of 2 ready')
      await send(page, 'room-ready')
      await send(guest, 'room-ready')
      await screenIs(page, 'play')
      await playing(page)
      const rows = page.getByRole('radio')
      await expect(rows).toHaveCount(3)
      for (const row of await rows.all()) {
        // oxlint-disable-next-line no-await-in-loop -- focus moves in order
        await test.step('focused and explained', async () => {
          await expect(row).toHaveAttribute('aria-disabled', 'true')
          await expect(row).toHaveAccessibleDescription(shellWords(language).difficultyOnline!)
          await row.focus()
          await expect(row).toBeFocused()
          await page.keyboard.press('Enter')
        })
      }
      const popup = page.locator('.popup .close')
      if (await popup.isVisible()) await popup.click()
      await shots(page, language, 'online')
      await expect(rows.nth(1)).toBeChecked()
      expect(await state(page)).not.toHaveProperty('changed')
    } finally {
      await guest.close()
      await game.close()
      await server.close()
    }
  })
}

test('C66 C87 a load keeps its level and replay follows recorded commands', async ({ page, served }) => {
  const copy = await framed(served.built, {})
  try {
    plusGame(copy.dir)
    await keep(page, { language: 'en', difficulty: 'hard', gpuNoted: true, flashSeen: true })
    await open(page, copy.url, '?levels')
    await screenIs(page, 'play')
    await expect.poll(() => state(page)).toMatchObject({ level: 'hard', changed: 1 })
    await send(page, 'pause')
    await send(page, 'save-slot-1')
    await send(page, 'settings')
    await send(page, 'accessibility')
    await page.getByRole('radio').first().click()
    await send(page, 'back')
    await send(page, 'back')
    await send(page, 'save-slot-2')
    await send(page, 'slot-1')
    await screenIs(page, 'play')
    await playing(page)
    await expect(page.getByRole('radio').last()).toBeChecked()
    expect(await state(page)).toMatchObject({ level: 'hard', changed: 1 })
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).difficulty, settingsKey)).toBe('gentle')
    await send(page, 'back')
    await send(page, 'back')
    await send(page, 'save-slot-3')
    await send(page, 'main-menu')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await expect.poll(() => state(page)).toMatchObject({ level: 'gentle', changed: 1 })
    await walkTo(page, 130, 170)
    await screenIs(page, 'win')
    await page.evaluate(() => window['__automata'].feed(null))
    await send(page, 'watch-replay')
    await expect(page.locator('.replay-bar')).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(() => (window['__automata'] as unknown as { replay(): { same: boolean } }).replay().same),
      )
      .toBe(true)
    expect(await state(page)).toMatchObject({ level: 'gentle', changed: 1 })
  } finally {
    await copy.close()
  }
})

test('C68 the action stays down between key and pad presses', async ({ page, served }) => {
  const copy = await framed(served.built, { turnSideways: false })
  try {
    await padStandIn(page)
    await keep(page, { language: 'en', gpuNoted: true, flashSeen: true })
    await open(page, copy.url)
    await send(page, 'pause')
    await send(page, 'settings')
    await send(page, 'controls')
    await page.keyboard.press('ArrowDown')
    await page.locator('[data-section=keys]').click()
    const tap = page.locator('.tap')
    await tap.click()
    await expect(tap).toBeChecked()
    await send(page, 'back')
    await send(page, 'back')
    await send(page, 'resume')
    await screenIs(page, 'play')
    const jumps = async () => (await players(page))[0]!.jumping
    const key = async () => {
      await page.keyboard.down('Space')
      await frames(page)
      await page.keyboard.up('Space')
    }
    const toggle = async (press: () => Promise<void>) => {
      await press()
      const first = await jumps()
      await expect.poll(jumps).toBeGreaterThan(first + 4)
      await press()
      await frames(page)
      const stopped = await jumps()
      await frames(page, 8)
      expect(await jumps()).toBe(stopped)
    }
    await toggle(key)
    await toggle(() => padPress(page, 0))
  } finally {
    await copy.close()
  }
})

test('C66 difficulty names and tap labels remain legible at all contrast settings', async ({ page, served }) => {
  const copy = await framed(served.built, {})
  try {
    levels(copy.dir)
    await keep(page, { language: 'en', flashSeen: true, gpuNoted: true })
    await open(page, copy.url, '?levels')
    await playing(page)
    async function contrast(selector: string) {
      await settled(page)
      await page.locator(selector).evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await frames(page, 5)
      for (const mode of [0, 1, 2]) {
        // oxlint-disable-next-line no-await-in-loop -- measure each palette on the same control
        await test.step('contrast ' + mode, async () => {
          await page.locator('.automata-shell').evaluate((node, value) => {
            node.classList.remove('contrast-1', 'contrast-2')
            node.classList.add('contrast-' + value)
          }, mode)
          expect(await painted(page.locator(selector))).toBeGreaterThanOrEqual(4.5)
        })
      }
    }
    await contrast('[role=radio][aria-checked=true]')
    await send(page, 'back')
    await send(page, 'controls')
    await page.keyboard.press('ArrowDown')
    await page.locator('[data-section=keys]').click()
    await contrast('.tap')
  } finally {
    await copy.close()
  }
})
