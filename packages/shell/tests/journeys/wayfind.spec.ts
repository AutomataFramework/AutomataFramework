import { test, expect, framed, open, frames, padStandIn, padPress } from '../lib/fixture.ts'
import { changeFile } from '../lib/change-file.ts'
import { addMap } from '../lib/map.ts'
import { keep } from '../lib/notice-page.ts'

for (const language of ['en', 'es']) {
  test(`B46–B50 and B71 · Wayfinding in ${language}`, async ({ page, served }, info) => {
    const copy = await framed(served.built, {})
    try {
      const es = language === 'es'
      addMap(copy.dir)
      await keep(page, es ? { language, textSize: 2, contrast: 2, readableFont: true } : { language })
      await padStandIn(page)
      await open(page, copy.url, '?wayfind&touch')
      const screen = page.locator('.game-screen')
      const mini = page.locator('[data-part=minimap] button:visible, [data-action=map]:visible')
      const goal = page.locator('.hud [aria-live] b')
      const arrow = page.locator('.goal-mark .direction')
      const button = (name: string) => screen.getByRole('button', { name, exact: true })
      const original = page.viewportSize()!
      async function shots(name: string) {
        async function shoot(width: number, height: number) {
          await page.setViewportSize({ width, height })
          await frames(page, 4)
          if (name === 'mini-goalout' || name === 'mini-press') await expect(arrow).toBeVisible()
          if (name.startsWith('map-')) {
            const overlaps = await screen.evaluate((root) => {
              const controls = Array.from(
                root.querySelectorAll('nav button,article button,header button,aside button'),
                (one) => one.getBoundingClientRect(),
              )
              return [...root.querySelectorAll('.drawing button')]
                .filter((one) => {
                  const box = one.getBoundingClientRect()
                  return (
                    box.width &&
                    controls.some(
                      (other) =>
                        box.left < other.right &&
                        box.right > other.left &&
                        box.top < other.bottom &&
                        box.bottom > other.top,
                    )
                  )
                })
                .map((one) => one.getAttribute('aria-label'))
            })
            expect(overlaps).toEqual([])
          }
          if (name === 'map-locked' && es && width === 640 && height === 183) {
            const [card, back, title, travel] = await screen
              .locator('article')
              .evaluate((article) =>
                [article, ...article.children].map((element) => element.getBoundingClientRect().toJSON()),
              )
            expect(back.right).toBeLessThanOrEqual(title.left)
            expect(Math.max(back.bottom, title.bottom)).toBeLessThanOrEqual(travel.top)
            expect(travel.top).toBeGreaterThanOrEqual(card.top)
            expect(travel.bottom).toBeLessThanOrEqual(card.bottom)
            expect(travel.left).toBeGreaterThanOrEqual(card.left)
            expect(travel.right).toBeLessThanOrEqual(card.right)
            expect(Math.min(back.width, back.height, travel.width, travel.height)).toBeGreaterThanOrEqual(44)
          }
          if (name === 'map-zoom') {
            const flag = screen.locator(".drawing [data-kind='goal']")
            await expect(flag.locator('[data-pointer]')).toBeVisible()
            expect(
              await flag.evaluate((one) => {
                const bounds = one.parentElement!.getBoundingClientRect()
                const box = one.getBoundingClientRect()
                return (
                  box.left >= bounds.left &&
                  box.top >= bounds.top &&
                  box.right <= bounds.right &&
                  box.bottom <= bounds.bottom
                )
              }),
            ).toBe(true)
          }
          await page.screenshot({
            path: `${process.env['WAYFIND_SHOTS'] ?? info.outputDir}/${name}-${width}x${height}-${es ? 'es-t2-most-dyslexia' : language}.png`,
            scale: 'css',
          })
        }
        await shoot(original.width, original.height)
        if (info.project.name === 'computer') {
          await shoot(640, 212)
          await shoot(640, 183)
          await page.setViewportSize(original)
          await frames(page, 4)
        }
      }
      await expect(goal).toHaveText(es ? 'Encuentra la puerta del este' : 'Find the east gate')
      await expect(arrow).toBeVisible()
      const error = await arrow.evaluate((path) => {
        const { canvas, view, scale } = window['__automata'].view()
        const rect = path.closest('svg')!.getBoundingClientRect()
        const dx = canvas.left + (1050 - view.left) * scale - rect.left - rect.width / 2
        const dy = canvas.top + (140 - view.top) * scale - rect.top - rect.height / 2
        return Math.abs(Number(path.getAttribute('transform')!.slice(7, -1)) - (Math.atan2(dy, dx) * 180) / Math.PI)
      })
      expect(error).toBeLessThanOrEqual(2)
      await shots('goal-line')
      await page.waitForFunction(() => window['__automata'].state().tick > 255)
      await expect(page.locator('[data-part=minimap]')).toHaveCSS('opacity', '0')
      await expect(page.locator('[data-part=objective]')).toHaveCSS('opacity', '0')
      if (await page.locator('[data-action=map]').isVisible()) await expect(mini).toHaveCSS('opacity', '1')
      await shots('goal-edge')
      await page.keyboard.down('ArrowRight')
      await expect(page.locator('[data-part=minimap]')).toHaveCSS('opacity', '1')
      await page.keyboard.up('ArrowRight')
      await shots('mini-goalout')
      await page.keyboard.press('h')
      await expect(page.locator('[data-part=objective]')).toHaveCSS('opacity', '1')
      await mini.focus()
      await shots('mini-press')
      if (info.project.name === 'computer') await mini.press('Enter')
      else await mini.tap()
      const east = button(es ? 'Puerta del este' : 'East gate')
      const north = button(es ? 'Puerta del norte' : 'North gate')
      const fit = button(es ? 'Ajustar mapa' : 'Fit map')
      await expect(east).toBeVisible()
      await expect(screen).not.toContainText(/Not found yet|Show|Forge|Landmarks|Lugares/)
      await shots('map-fit')
      const gates = screen.locator('aside button').filter({ hasText: es ? 'Puertas' : 'Gates' })
      await gates.click()
      await expect(east).toHaveCount(0)
      await shots('map-filter')
      await gates.click()
      await button(es ? 'Acercar' : 'Zoom in').click()
      await shots('map-zoom')
      const drawing = screen.locator('section svg g[transform]')
      const zoomed = await drawing.getAttribute('transform')
      await button(es ? 'Buscarme' : 'Find me').click()
      await expect(drawing).not.toHaveAttribute('transform', zoomed!)
      await button(es ? 'Alejar' : 'Zoom out').click()
      await fit.click()
      await screen.locator('.surface').press('Enter')
      await screen.locator('article button').last().click()
      await expect(screen.locator('.pin')).toBeVisible()
      await screen.locator('.pin').click()
      await screen.locator('article button').last().click()
      await expect(screen.locator('.pin')).toHaveCount(0)
      await north.click()
      await expect(screen.locator('article [data-travel]')).toBeDisabled()
      await shots('map-locked')
      await fit.click()
      if (info.project.name === 'computer') await east.press('Enter')
      else if (info.project.name === 'tablet') {
        await east.focus()
        await padPress(page, 0)
      } else await east.tap()
      await shots('map-place')
      const travel = screen.locator('article [data-travel]')
      if (info.project.name === 'computer') await travel.press('Enter')
      else if (info.project.name === 'tablet') {
        await travel.focus()
        await padPress(page, 0)
      } else await travel.tap()
      await screen.locator('[role=dialog] button').last().click()
      await expect(travel).toBeEnabled()
      await expect(page.locator('.level-fade')).toHaveCount(0)
      await travel.click()
      await shots('map-ask')
      const yes = screen.locator('[role=dialog] .primary')
      await expect(yes).toBeFocused()
      if (info.project.name === 'computer') await page.keyboard.press('Enter')
      else if (info.project.name === 'tablet') await padPress(page, 0)
      else await yes.tap()
      await expect(screen).toHaveCount(0)
      await expect(page.locator('.level-fade')).toBeAttached()
      await expect(goal).toHaveText(es ? 'Encuentra la puerta del norte' : 'Find the north gate')
      await expect(arrow).toHaveCount(0)
    } finally {
      await copy.close()
    }
  })
}
test('B48 B49 · always-on map shows a saved pin and an in-view flag', async ({ page, served }, info) => {
  const copy = await framed(served.built, {})
  try {
    addMap(copy.dir, true)
    await keep(page, { language: 'en' })
    await open(page, copy.url, '?wayfind&nearby')
    await page.waitForFunction(() => window['__automata'].state().tick > 200)
    await expect(page.locator('.goal-mark')).toBeVisible()
    await expect(page.locator('.direction')).toHaveCount(0)
    const { width, height } = page.viewportSize()!
    await page.screenshot({
      path: `${process.env['WAYFIND_SHOTS'] ?? info.outputDir}/goal-inview-${width}x${height}-en.png`,
      scale: 'css',
    })
    const mini = page.locator('[data-part=minimap] button:visible, [data-action=map]:visible')
    await expect(page.locator('[data-part=minimap]')).toHaveCSS('opacity', '1')
    await mini.click()
    const screen = page.locator('.game-screen')
    await screen.getByRole('button', { name: 'Find me' }).click()
    await screen.locator('.surface').press('Enter')
    await screen.locator('article button').last().click()
    await screen.locator('[data-tab-bar] > button').last().click()
    await page.setViewportSize({ width: 900, height: 600 })
    await expect(mini.locator('.pin')).toBeVisible()
    const send = (name: string) => page.evaluate((event) => window['__automata'].send(event), name)
    await send('pause')
    await send('save')
    await send('save-slot-2')
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('automata:test-game:save:2')))
      .toContain('map.town.pin.0')
  } finally {
    await copy.close()
  }
})

test('a waypoint leads around a wall and clearing it restores the tracked goal', async ({ page, served }, info) => {
  const copy = await framed(served.built, {})
  try {
    addMap(copy.dir, true)
    changeFile(copy.dir, 'roads.json', () => ({
      kind: 'paths',
      format: 2,
      id: 'roads',
      grid: {
        cellSize: 100,
        diagonals: false,
        rows: ['.....#.....', '.....#.....', '.....#.....', '...........', '...........', '...........'],
      },
    }))
    await keep(page, { language: 'en' })
    await open(page, copy.url, '?wayfind&touch')
    const mini = page.locator('[data-part=minimap] button:visible, [data-action=map]:visible')
    await mini.click()
    const screen = page.locator('.game-screen')
    const route = screen.locator('[data-layer="route"]')
    const goal = await route.getAttribute('d')
    expect(goal).toMatch(/L450 350L550 350L650 350.*L1050 140$/)
    await expect(route).toHaveAttribute('stroke-dasharray', '7 6')
    await screen.getByRole('button', { name: 'East gate' }).click()
    const set = screen.getByRole('button', { name: 'Set waypoint' })
    await set.click()
    await expect(route).toHaveAttribute('d', /L450 350L550 350L650 350.*L930 225$/)
    const marker = screen.locator('[data-kind=waypoint]')
    await expect(marker.locator('circle')).toBeVisible()
    await page.screenshot({ path: info.outputPath('waypoint.png'), scale: 'css' })
    await screen.locator('[data-tab-bar] > button').last().click()
    await page.setViewportSize({ width: 1000, height: 720 })
    await expect(mini.locator('[data-layer=route]')).toHaveAttribute('stroke-dasharray', '3 3')
    await expect(mini.locator('[data-layer=route]')).toHaveAttribute('d', /L930 225$/)
    await expect(mini.locator('[data-objective]')).toBeVisible()
    await mini.click()
    await marker.click()
    await screen.locator('article').getByRole('button', { name: 'Clear waypoint' }).click()
    await expect(marker).toHaveCount(0)
    await expect(route).toHaveAttribute('d', goal!)
    await screen.locator('.surface').press('Enter')
    await set.click()
    await expect(route).toHaveAttribute('d', /L550 260$/)
    await screen.locator('aside').getByRole('button', { name: 'Clear waypoint' }).click()
    await expect(route).toHaveAttribute('d', goal!)
  } finally {
    await copy.close()
  }
})

test('crossing the bridge follows player height and keeps the two fog masks separate', async ({ page, served }) => {
  const copy = await framed(served.built, {})
  try {
    addMap(copy.dir, 'explore')
    await page.setViewportSize({ width: 1280, height: 720 })
    await keep(page, { language: 'en' })
    await open(page, copy.url, '?wayfind')
    const mini = page.locator('[data-part=minimap] button')
    await expect(mini.locator('[mask] [data-layer=floor]')).toBeVisible()
    await page.keyboard.down('ArrowRight')
    await expect(mini.locator('[mask] image')).toHaveAttribute('href', 'bridge.png')
    await page.keyboard.up('ArrowRight')
    await mini.click()
    const screen = page.locator('.game-screen')
    const bridge = screen.getByRole('button', { name: 'Bridge', exact: true })
    await expect(bridge).toHaveAttribute('aria-pressed', 'true')
    const mask = screen.locator('mask path')
    await expect(mask).toHaveCount(1)
    const revealed = await mask.getAttribute('d')
    await screen.getByRole('button', { name: 'Street', exact: true }).click()
    await expect(screen.locator('[mask] [data-layer=floor]')).toBeVisible()
    await expect(mask).not.toHaveAttribute('d', revealed!)
    await screen.getByRole('button', { name: 'Find me' }).click()
    await expect(bridge).toHaveAttribute('aria-pressed', 'true')
    await expect(screen.locator('[mask] image')).toHaveAttribute('href', 'bridge.png')
    await expect(mask).toHaveAttribute('d', revealed!)
  } finally {
    await copy.close()
  }
})
