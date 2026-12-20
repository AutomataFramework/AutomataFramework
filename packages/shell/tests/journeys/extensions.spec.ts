import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { changeFile, expect, framed, open, test } from '../lib/fixture.ts'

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
