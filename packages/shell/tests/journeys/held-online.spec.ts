import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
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
    changeFile(game.dir, 'automata.json', (file) => {
      const content = file.content as unknown[]
      content.push({ id: 'pack', kind: 'select', path: 'screens/pack.json' })
      return file
    })
    changeFile(game.dir, 'screens/flow.json', (file) => {
      const screens = file.screens as Record<string, Record<string, unknown>>
      screens.play!.select = 'pack'
      return file
    })
    writeFileSync(
      join(game.dir, 'screens/pack.json'),
      JSON.stringify({
        format: 1,
        id: 'pack',
        kind: 'select',
        tabs: [{ type: 'inventory', id: 'bag', items: 'items' }],
      }),
    )
    await keep(peer, { language: 'en', flashSeen: true })
    await Promise.all(
      both.map(async (windowPage) => {
        await open(windowPage, game.url)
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
  } finally {
    await peer.close()
    await game.close()
    await server.close()
  }
})
