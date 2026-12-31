import type { Page } from '@playwright/test'
import { uiGame } from '../fixtures/ui-v2/game.ts'
import { audit } from '../lib/audit/audit.ts'
import { compareThemes, layoutBoxes } from '../lib/audit/layout-boxes.ts'
import { prepareScene } from '../lib/audit/scenes.ts'
import { changeFile, expect, frames, open, screenIs, test } from '../lib/fixture.ts'

test.use({ deviceScaleFactor: 2 })

const sizes = {
  desk: { x: 137, y: 40, width: 1006, height: 640 },
  'se-p': { x: 0, y: 99, width: 375, height: 534 },
  'se-l': { x: 47, y: 52, width: 573, height: 289 },
  zero: { x: 0, y: 52, width: 667, height: 289 },
}

async function geometry(page: Page, size: keyof typeof sizes, map: boolean) {
  const part = (name: string) => page.locator('[data-part=' + name + ']')
  const menu = sizes[size]
  const rail = size === 'se-l' || size === 'zero'
  const sheet = size === 'se-p'
  const head = rail ? 44 : sheet ? 48 : 60
  const x = menu.x + (rail ? 48 : 0)
  const width = menu.width - (rail ? 48 : 0)
  const y = menu.y + head + (rail ? 0 : sheet ? 44 : 48)
  const height = rail ? 245 : sheet ? 442 : 492
  expect(await part('menu').boundingBox()).toEqual(menu)
  expect(await part('menu-head').boundingBox()).toEqual({ x, y: menu.y, width, height: head })
  expect(await part('tabbar').boundingBox()).toEqual(
    rail ? { ...menu, width: 48 } : { x, y: menu.y + head, width, height: sheet ? 44 : 48 },
  )
  expect(await part('menu-body').boundingBox()).toEqual({ x, y, width, height })
  expect(await part('menu-foot').boundingBox()).toEqual(size === 'desk' ? { x, y: 640, width, height: 40 } : null)
  const detail = rail ? width / (map ? 2.7 : 2.3) : 320
  const split = width - detail
  expect(await part('master').boundingBox()).toEqual({
    x,
    y,
    width: sheet ? width : expect.closeTo(split, 1),
    height: sheet ? 369 : height,
  })
  expect(await part('detail').boundingBox()).toEqual(
    sheet
      ? { x, y: y + 369, width, height: 73 }
      : { x: expect.closeTo(x + split, 1), y, width: expect.closeTo(detail, 1), height },
  )
}

async function showMenu(page: Page, url: string, phone: boolean) {
  await open(page, url)
  await screenIs(page, 'play')
  if (phone) {
    const canvas = page.locator('canvas')
    await canvas.dispatchEvent('pointerdown', { pointerType: 'touch' })
    await canvas.dispatchEvent('pointerup', { pointerType: 'touch' })
    await expect(page.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'touch')
  }
  await page.locator('[data-action=menu]').dispatchEvent('click')
  await expect(page.getByRole('tab')).toHaveCount(5)
  await expect(page.locator('[data-part=hud]')).toHaveCSS('visibility', 'hidden')
  await expect(page.locator('[data-part=hud]')).toHaveJSProperty('inert', true)
  await expect(page.locator('[data-part=hud] :focus')).toHaveCount(0)
}

for (const size of ['desk', 'se-p', 'se-l', 'zero'] as const) {
  for (const stress of [false, true]) {
    test(`empty menu geometry and HUD isolation on ${size} at ${stress ? 'Spanish text size 2' : 'default size'}`, async ({
      page,
    }, info) => {
      const frame = size === 'zero' ? 'se-l' : size
      const game = await uiGame(frame !== 'desk')
      try {
        await prepareScene(page, { frame, view: 'map', stress, zeroInsets: size === 'zero' })
        async function snapshot(style: string) {
          changeFile(game.built, 'theme.json', (file) => ({ ...file, style }))
          await showMenu(page, game.url + '&empty-menu', frame !== 'desk')
          await expect(page.locator('.automata-shell')).toHaveAttribute('data-theme', style)
          await geometry(page, size, false)
          const map = page.getByRole('tab').nth(1)
          await map.dispatchEvent('click')
          await expect(map).toHaveAttribute('aria-selected', 'true')
          await frames(page, 3)
          await geometry(page, size, true)
          await expect(map).toBeInViewport({ ratio: 1 })
          const { hudHits, findings } = await audit(page, frame, size === 'zero')
          expect(hudHits).toBe(0)
          // The empty fixture has no content or actions. Every other audit must pass.
          expect(findings).toEqual([
            { check: 'primary', detail: '0' },
            { check: 'actions', detail: '0' },
          ])
          await page.screenshot({ path: info.outputPath(size + '-' + style + '.png'), scale: 'css' })
          return layoutBoxes(page)
        }
        const base = await snapshot('base')
        const modern = await snapshot('modern')
        const retro = await snapshot('retro')
        expect(compareThemes({ base, modern, retro })).toEqual({ baseModern: 0, baseRetro: 0, modernRetro: 0 })
        await page.locator('[data-part=menu-close]').click()
        await expect(page.locator('[data-part=hud]')).toBeVisible()
        await expect(page.locator('[data-part=hud]')).toHaveJSProperty('inert', false)
      } finally {
        await game.close()
      }
    })
  }
}

test('menu fades follow hidden edges through scrolling and content resizing', async ({ page }) => {
  const game = await uiGame()
  try {
    await prepareScene(page, { frame: 'desk', view: 'inventory' })
    await showMenu(page, game.url + '&empty-menu', false)
    const pane = page.locator('[data-part=master]')
    await pane.evaluate((node) => {
      node.style.overflow = 'auto'
      const content = document.createElement('div')
      content.style.cssText = 'flex:none;width:1000px;height:900px'
      node.append(content)
    })
    async function edges(expected: string) {
      await frames(page, 3)
      const faded = await pane.evaluate((node) => {
        const style = getComputedStyle(node)
        return [...'lrtb']
          .filter(
            (edge) => style.maskImage !== 'none' && style.getPropertyValue('--fade-' + edge).trim() === 'transparent',
          )
          .join('')
      })
      expect(faded).toBe(expected)
      expect((await audit(page, 'desk')).findings.filter((issue) => issue.check.endsWith('-fade'))).toEqual([])
    }
    await edges('rb')
    await pane.evaluate((node) => node.scrollTo(100, 100))
    await edges('lrtb')
    await pane.evaluate((node) => node.scrollTo(node.scrollWidth, node.scrollHeight))
    await edges('lt')
    await pane.evaluate((node) => node.firstElementChild!.removeAttribute('style'))
    await edges('')
    await page.keyboard.press(']')
    await expect(page.locator('[data-part=menu]')).toHaveAttribute('data-menu', 'map')
    await page.keyboard.press('[')
    await expect(page.locator('[data-part=menu]')).toHaveAttribute('data-menu', 'inventory')
    await page.setViewportSize({ width: 600, height: 480 })
    await frames(page, 3)
    expect(await page.locator('[data-part=menu]').boundingBox()).toEqual({ x: 16, y: 16, width: 568, height: 448 })
  } finally {
    await game.close()
  }
})

test('the landscape rail leaves the first skill visible beside its action', async ({ page }) => {
  const game = await uiGame(true)
  try {
    await prepareScene(page, { frame: 'se-l', view: 'skills', stress: true })
    await showMenu(page, game.url, true)
    await page.getByRole('tab').nth(3).dispatchEvent('click')
    const skills = page.locator('[data-menu=skills]')
    await expect(skills.locator('section button').first()).toBeInViewport({ ratio: 1 })
    await expect(skills.locator('article button')).toBeInViewport({ ratio: 1 })
    expect(await skills.boundingBox()).toEqual(sizes['se-l'])
  } finally {
    await game.close()
  }
})

test('a narrow landscape rail keeps Shop controls clear and map glyphs at marker size', async ({ page }, info) => {
  const game = await uiGame()
  try {
    changeFile(game.built, 'pack.json', (file) => ({
      ...file,
      tabs: [...(file['tabs'] as unknown[]), { type: 'stats', id: 'stats', stats: 'progress' }],
    }))
    await prepareScene(page, { frame: 'se-l', view: 'shop', zeroInsets: true })
    await page.setViewportSize({ width: 480, height: 360 })
    await open(page, game.url + '&markers')
    await screenIs(page, 'play')
    await page.locator('[data-action=menu]').dispatchEvent('click')
    await expect(page.getByRole('tab')).toHaveCount(6)
    const shop = page.getByRole('tab', { name: 'Shop' })
    await shop.click()
    const controls = page.locator('[data-part=purse] nav')
    await expect(controls).toBeVisible()
    expect(await page.locator('[data-part=tabbar]').boundingBox()).toEqual({ x: 0, y: 0, width: 48, height: 360 })
    await expect(shop).toHaveCSS('width', '47px')
    expect((await controls.boundingBox())!.x).toBeGreaterThanOrEqual(48)
    await page.screenshot({ path: info.outputPath('shop-rail.png'), scale: 'css' })

    await page.getByRole('tab', { name: 'Map' }).click()
    const drawing = page.locator('[data-menu=map] .drawing')
    await drawing.evaluate((node) => node.setAttribute('data-part', 'map-view'))
    const glyph = page.locator('[data-part=map-view] button[data-kind=waypoint] svg')
    await expect(glyph).toHaveCSS('width', '24px')
    await expect(glyph).toHaveCSS('height', '24px')
    await page.screenshot({ path: info.outputPath('map-rail.png'), scale: 'css' })
  } finally {
    await game.close()
  }
})
