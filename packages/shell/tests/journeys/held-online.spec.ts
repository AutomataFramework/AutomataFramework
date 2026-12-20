import { addPack } from '../lib/pack.ts'
import { startRoomServer } from '../../../rooms/src/index.ts'
import { changeFile, expect, open, players, screenIs, test } from '../lib/fixture.ts'
import { localGame } from '../lib/local-game.ts'
import { keep, send } from '../lib/notice-page.ts'
import { closeSix } from '../lib/six-languages.ts'

test.afterAll(closeSix)
test('an online Select hold idles one player while the peer keeps moving', async ({ page, browser }) => {
  const server = await startRoomServer({ port: 0 })
  const game = await localGame(page, 2, 'en', 0, 'http://127.0.0.1:' + server.port)
  const peer = await browser.newPage()
  const both = [page, peer]
  try {
    addPack(game.dir)
    changeFile(game.dir, 'automata.json', (file) => ({ ...file, start: 'menu' }))
    await keep(peer, { language: 'en', flashSeen: true })
    await Promise.all(
      both.map(async (windowPage) => {
        await open(windowPage, game.url, '?pack')
        await send(windowPage, 'skip')
        await windowPage.getByRole('button', { name: 'Multiplayer', exact: true }).click()
      }),
    )
    await page.locator('.choices button').filter({ hasText: 'Make a room' }).click()
    const heading = page.locator('.room h1')
    await expect(heading).toHaveText(/^[A-Z2-9]{4}$/)
    await peer.locator('.choices button').filter({ hasText: 'Join a room' }).click()
    await peer.keyboard.type((await heading.innerText()).trim())
    await expect(page.locator('.room p')).toHaveText('0 of 2 ready')
    await Promise.all(both.map((windowPage) => windowPage.getByRole('button', { name: 'Ready', exact: true }).click()))
    await Promise.all(both.map((windowPage) => screenIs(windowPage, 'play')))
    const before = await players(page)
    await Promise.all(
      both.map((windowPage, index) =>
        windowPage.evaluate((player) => {
          window['__automata'].feedRuns([
            [1, [{ down: player === 0 ? ['select'] : [], sticks: {} }]],
            [40, [{ down: [], sticks: { move: [1, 0] } }]],
            [100, [{ down: [], sticks: {} }]],
          ])
        }, index),
      ),
    )
    await expect.poll(async () => (await players(page))[1]!.x).toBeGreaterThan(before[1]!.x)
    await expect.poll(async () => (await players(peer))[1]!.x).toBeGreaterThan(before[1]!.x)
    for (const positions of await Promise.all(both.map(players))) expect(positions[0]!.x).toBe(before[0]!.x)
    // The room applies the drop on a later tick. Losing the last copy must release the grid.
    const grid = page.locator('[data-pack]')
    await grid.locator('section button').nth(1).click()
    await grid.getByRole('button', { name: 'Drop' }).click()
    await expect(grid.getByRole('dialog')).toHaveCount(0)
    await expect(grid.locator('section button')).toHaveCount(2)
    await grid.locator('section button').first().click()
    await expect(grid.getByRole('dialog')).toBeVisible()
  } finally {
    await peer.close()
    await game.close()
    await server.close()
  }
})
