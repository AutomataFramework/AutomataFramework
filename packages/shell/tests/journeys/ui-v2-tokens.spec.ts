import { tokenNames } from '../../src/ui-v2/tokens.ts'
import { expect, open, test } from '../lib/fixture.ts'
import { keep } from '../lib/notice-page.ts'

test.use({ deviceScaleFactor: 2 })

for (const [style, contrast, accent, radius, floor] of [
  ['base', 0, '#f4f6f9', '14px', '#242b34'],
  ['modern', 0, '#f6f8fb', '26px', '#303744'],
  ['retro', 0, '#ffd23f', '0px', '#1b2157'],
  ['modern', 2, '#fff', '26px', '#303744'],
  ['retro', 2, '#ffd23f', '0px', '#1b2157'],
] as const) {
  test(`the shell applies ${style} paint and a game override at contrast ${contrast}`, async ({ page, game }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await keep(page, { contrast })
    const entry = { kind: 'theme', id: 'theme', path: 'config/theme.json' }
    await page.route('**/automata.json', async (route) => {
      const response = await route.fetch()
      const manifest = await response.json()
      manifest.content.push(entry)
      await route.fulfill({ response, json: manifest })
    })
    await page.route('**/config/theme.json', (route) =>
      route.fulfill({ json: { kind: 'theme', id: 'theme', format: 1, style, tokens: { '--map-wall': '#123456' } } }),
    )
    await open(page, game)
    const root = page.locator('.automata-shell')
    await expect(root).toHaveAttribute('data-theme', style)
    const paint = await root.evaluate((node, names) => {
      const computed = getComputedStyle(node)
      return Object.fromEntries(names.map((name) => [name, computed.getPropertyValue(name).trim()]))
    }, tokenNames)
    expect(Object.keys(paint).filter((name) => !paint[name])).toEqual([])
    expect(paint).toMatchObject({
      '--accent': accent,
      '--r-menu': radius,
      '--map-floor': floor,
      '--map-wall': '#123456',
    })
  })
}
