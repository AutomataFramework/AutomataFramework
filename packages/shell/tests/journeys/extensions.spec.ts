import { send } from '../lib/game-pieces.ts'
import { checkSelectContrast } from '../lib/select-contrast.ts'
import { keep } from '../lib/notice-page.ts'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  changeFile,
  screenIs,
  ownCopy,
  reopened,
  expect,
  framed,
  open,
  test,
  padPress,
  padStandIn,
  frames,
  padHold,
  players,
} from '../lib/fixture.ts'

test('E21 · startGame rejects unmatched UI before requesting the manifest', async ({ page, served }) => {
  const manifests: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/automata.json')) manifests.push(request.url())
  })
  const failure = page.waitForEvent('pageerror')
  await page.goto(served.url + '?uiOnly')
  expect((await failure).message).toContain('Hand in the "atlas" extension with its UI.')
  expect(manifests).toEqual([])
})

for (const [width, height] of [
  [360, 640],
  [640, 360],
] as const) {
  test.describe(`${width} by ${height}`, () => {
    test('E24 · an extension draws a HUD piece, overlay, Select tab and game screen', async ({
      page,
      served,
    }, info) => {
      await page.setViewportSize({ width, height })
      const copy = await framed(served.built, {})
      try {
        const entry = { id: 'guide', kind: 'select', path: 'guide.json' }
        changeFile(copy.dir, 'automata.json', (file) => ({
          ...file,
          extensions: ['atlas'],
          content: [...(file.content as unknown[]), entry],
        }))
        writeFileSync(
          join(copy.dir, entry.path),
          JSON.stringify({
            format: 1,
            id: entry.id,
            kind: entry.kind,
            tabs: [
              { type: 'routes', id: 'river', label: 'stars' },
              { type: 'routes', id: 'hill', label: 'goal' },
            ],
          }),
        )
        changeFile(copy.dir, 'screens/hud.json', (file) => ({
          ...file,
          items: [{ type: 'compass', direction: 'North' }],
        }))
        await open(page, copy.url, '?extension')
        await expect(page.getByText('Compass North')).toBeInViewport()
        await page.screenshot({ path: info.outputPath('play.png') })
        const routes = page.getByRole('button', { name: 'Open routes' })
        if (info.project.use.hasTouch) await routes.tap()
        else await routes.click()
        await expect(page.getByText('Routes river')).toBeInViewport()
        await page.getByRole('button', { name: 'Goal', pressed: false }).click()
        await expect(page.getByText('Routes hill')).toBeInViewport()
        await page.screenshot({ path: info.outputPath('tab.png') })
        await page.keyboard.press('Escape')
        await expect(page.getByText('Routes hill')).toHaveCount(0)
        await page.getByRole('button', { name: 'Open atlas' }).click()
        await expect(page.getByText('Atlas world')).toBeInViewport()
        await page.screenshot({ path: info.outputPath('screen.png') })
      } finally {
        await copy.close()
      }
    })
  })
}

test('H13 · a compass can override the extension visibility rule without leaving its slot', async ({
  page,
  served,
}) => {
  const copy = await framed(served.built, {})
  try {
    changeFile(copy.dir, 'automata.json', (file) => ({ ...file, extensions: ['atlas'] }))
    changeFile(copy.dir, 'screens/hud.json', (file) => ({
      ...file,
      items: [
        { type: 'compass', direction: 'North' },
        { type: 'compass', direction: 'West', show: { on: ['change'] } },
      ],
    }))
    await open(page, copy.url, '?extension')
    const north = page.locator('.hud .chip').filter({ hasText: 'Compass North' })
    const west = page.locator('.hud .chip').filter({ hasText: 'Compass West' })
    await expect(north).toHaveCSS('opacity', '1')
    await expect(west).toHaveCSS('opacity', '0')
    await expect(west).toHaveCSS('pointer-events', 'none')
    await page.evaluate(() => document.fonts.ready.then(() => true))
    const box = await west.boundingBox()
    await page.evaluate(() => window['__automata'].feedRuns([[1, [{ down: ['peek'], sticks: {} }]]]))
    await expect(west).toHaveCSS('opacity', '1')
    expect(await west.boundingBox()).toEqual(box)
  } finally {
    await copy.close()
  }
})

for (const [language, textSize] of [
  ['en', 0],
  ['es', 2],
  ['en', 2],
  ['es', 0],
] as const) {
  test(`V-1 · Select controls, focus and whole rows in ${language} at size ${textSize}`, async ({
    page,
    served,
  }, info) => {
    const copy = await framed(served.built, {})
    try {
      await padStandIn(page)
      await keep(page, { language, textSize, flashSeen: true })
      changeFile(copy.dir, 'automata.json', (file) => ({
        ...file,
        extensions: ['atlas'],
        content: [...(file.content as unknown[]), { id: 'guide', kind: 'select', path: 'guide.json' }],
      }))
      changeFile(copy.dir, 'screens/flow.json', (file) => {
        const screens = file.screens as Record<string, Record<string, unknown>>
        screens.play!.select = 'guide'
        return file
      })
      changeFile(copy.dir, 'config/controls.json', (file) => ({
        ...file,
        actions: [
          ...(file.actions as unknown[]),
          { id: 'select', label: 'goal', kind: 'button', keys: ['KeyI'], pad: ['button:8'] },
        ],
      }))
      writeFileSync(
        join(copy.dir, 'guide.json'),
        JSON.stringify({
          format: 1,
          kind: 'select',
          id: 'guide',
          tabs: [
            { type: 'routes', id: 'river', label: 'stars' },
            { type: 'routes', id: 'hill', label: 'goal' },
          ],
        }),
      )
      await open(page, copy.url, '?extension')
      const pair = page.locator('[data-part=system-bar]')
      const menu = page.locator('.game-screen')
      const rows = menu.locator('.items button')
      const tick = () => page.evaluate(() => window['__automata'].state().tick)
      for (const [width, height] of [
        [360, 640],
        [640, 183],
        [640, 212],
        [320, 640],
        [479, 640],
        [480, 640],
        [1280, 720],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop -- resize the same running game in order
        await test.step(String(width) + ' by ' + height, async () => {
          await page.setViewportSize({ width, height })
          await frames(page)
          await expect(pair).toBeVisible()
          if (height <= 212) expect(await pair.boundingBox()).toMatchObject({ width: 89, height: 44 })
          if (height === 183) {
            await page.getByText('Collect').click()
            await expect(page.locator('.lane .message')).toBeVisible()
            await checkSelectContrast(page.locator('.lane .message'))
            await checkSelectContrast(pair.locator('button').first())
          }
          await page.screenshot({ path: info.outputPath('play-' + width + '-' + height + '.png') })
          if (info.project.use.hasTouch) await pair.locator('button').first().tap()
          else await pair.locator('button').first().click()
          await expect(rows.first()).toBeFocused()
          await expect(rows.first()).toBeInViewport({ ratio: 1 })
          if (height === 183) await expect(menu.locator('[role=img]')).toBeVisible()
          await expect(page.locator('.hud,.touch,.action-hints')).toHaveCount(0)
          await expect(menu.locator('.tabs svg')).toHaveCount(2)
          await expect(menu.locator('.scroll-bar')).toBeVisible()
          await expect(menu.locator('h1')).toHaveText(
            width < 600
              ? ((await menu.locator('.tabs button').first().getAttribute('aria-label')) ?? '')
              : language === 'es'
                ? 'Mochila'
                : 'Select',
          )
          if (height === 183 || width === 360 || width === 1280) {
            await checkSelectContrast(menu.locator('.tabs [aria-pressed=true]'))
            await checkSelectContrast(rows.first())
          }
          await page.screenshot({ path: info.outputPath('menu-' + width + '-' + height + '.png') })
          if (width === 320) {
            const targets = await menu
              .locator('.tabs button')
              .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect()))
            for (const target of targets) {
              expect(target.width).toBeGreaterThanOrEqual(44)
              expect(target.height).toBeGreaterThanOrEqual(44)
            }
          }
          if (height === 183) {
            await rows.first().click()
            const card = menu.locator('.items [role=dialog]')
            await expect(card).toBeVisible()
            expect(
              await card.evaluate((node) => node.clientHeight === node.parentElement!.parentElement!.clientHeight),
            ).toBe(true)
            await expect(menu.locator('.scroll-bar')).toBeHidden()
            await expect(menu.locator('[role=img],.items ~ span[aria-hidden]')).toHaveCount(0)
            await page.screenshot({ path: info.outputPath('card.png') })
            await page.keyboard.press('Escape')
            await expect(rows.first()).toBeFocused()
          }
          if (width === 360) await menu.locator('button[aria-label]:not([aria-pressed])').last().click()
          else await page.keyboard.press('Escape')
          await expect(menu).toHaveCount(0)
        })
      }
      await page.keyboard.down('i')
      await expect(menu).toBeVisible()
      await page.keyboard.up('i')
      await frames(page)
      await page.keyboard.down('i')
      await expect(menu).toHaveCount(0)
      await page.keyboard.up('i')
      await frames(page)
      await padPress(page, 8)
      await expect(rows.first()).toBeFocused()
      const held = await tick()
      const before = await players(page)
      expect(before.length).toBeGreaterThan(0)
      await page.keyboard.press('Tab')
      await expect(rows.nth(1)).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('ArrowDown')
      await expect(rows.nth(1)).toBeFocused()
      await padPress(page, 13)
      await expect(rows.nth(2)).toBeFocused()
      await padPress(page, 0)
      await expect(page.getByText('Route details')).toBeVisible()
      await padPress(page, 1)
      await expect(rows.nth(2)).toBeFocused()
      await padHold(page, 13, true)
      await expect
        .poll(() => rows.evaluateAll((all) => all.findIndex((row) => row === document.activeElement)))
        .toBeGreaterThan(3)
      await padHold(page, 13, false)
      await padPress(page, 5)
      await expect(rows.first()).toHaveText('Routes hill')
      await padPress(page, 4)
      await expect(rows.first()).toHaveText('Routes river')
      await page.keyboard.press(']')
      await expect(rows.first()).toHaveText('Routes hill')
      await page.keyboard.press('[')
      await expect(rows.first()).toHaveText('Routes river')
      await page.evaluate(() => Object.assign(navigator.getGamepads()[0]!.axes, { 3: 1 }))
      await expect.poll(() => menu.locator('.items').evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
      await page.evaluate(() => Object.assign(navigator.getGamepads()[0]!.axes, { 3: 0 }))
      await page.keyboard.down('ArrowRight')
      await page.keyboard.down('Space')
      expect(await tick()).toBe(held)
      await padPress(page, 1)
      await expect(menu).toHaveCount(0)
      await expect.poll(tick).toBeGreaterThan(held)
      expect(await players(page)).toEqual(before)
      await page.keyboard.up('Space')
      await page.keyboard.up('ArrowRight')
      await padPress(page, 8)
      await expect(menu).toBeVisible()
      await rows.first().click()
      await expect(page.getByText('Route details')).toBeVisible()
      await page.goBack()
      await expect(page.getByText('Route details')).toHaveCount(0)
      await expect(menu).toBeVisible()
      await page.goBack()
      await expect(menu).toHaveCount(0)
      await page.goBack()
      await expect(page.locator('.screen')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(pair).toBeVisible()
      await padPress(page, 8)
      await expect(menu).toBeVisible()
      await padPress(page, 9)
      await expect(menu).toHaveCount(0)
      await expect(page.locator('.screen')).toBeVisible()
    } finally {
      await copy.close()
    }
  })
}

test('extension flags persist in Settings and the HUD follows a saved store', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  try {
    changeFile(copy.dir, 'screens/hud.json', (file) => ({
      ...file,
      items: [{ type: 'text', label: 'stars', shows: 'game.score:run.points', where: 'top-left' }],
    }))
    await open(page, copy.url, '?extension-score')
    const settings = async () => {
      await send(page, 'skip')
      await screenIs(page, 'menu')
      await send(page, 'settings')
      await screenIs(page, 'settings')
      return page.getByRole('switch', { name: /stars/i })
    }
    const toggle = await settings()
    await expect(toggle).toHaveAccessibleDescription('Show stars during play.')
    await expect(toggle).toBeChecked()
    await toggle.click()
    await expect(toggle).not.toBeChecked()
    await page.reload()
    await reopened(page)
    await expect(await settings()).not.toBeChecked()
    await send(page, 'back')
    await screenIs(page, 'menu')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    const chip = page.locator('.hud .chip.text')
    await expect(chip).toContainText(/[1-9]/)
    const first = await chip.textContent()
    await expect.poll(() => chip.textContent()).not.toBe(first)
  } finally {
    await copy.close()
  }
})
