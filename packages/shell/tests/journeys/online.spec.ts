import { hold, orientation } from '../lib/turn.ts'
import { required, leave } from '../lib/fullscreen.ts'
import type { Page } from '@playwright/test'
import { startRoomServer } from '../../../rooms/src/index.ts'
import { test, expect, open, players, screenIs, frames, padPress, padStandIn } from '../lib/fixture.ts'
import { localGame } from '../lib/local-game.ts'
import { keep, send, settled } from '../lib/notice-page.ts'
import { board, disconnect, hintsFit, picture } from '../lib/online-boards.ts'
import { closeSix, six, shellWords } from '../lib/six-languages.ts'
import { replayRecording } from '../lib/local-replay.ts'

test.afterAll(closeSix)
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
const notice = (page: Page, name: string) => page.locator('[data-notice="' + name + '"]')
const hash = (page: Page) => page.evaluate(() => window['__automata'].online.hashes())
async function agree(first: Page, second: Page, after: number) {
  await expect
    .poll(
      async () => {
        const [left, right] = await Promise.all([hash(first), hash(second)])
        const common = left.findLast((one) => one.tick > after && right.some((other) => one.tick === other.tick))
        return !!common && right.some((other) => other.tick === common.tick && common.hash === other.hash)
      },
      { timeout: 15000 },
    )
    .toBe(true)
}

test('O11 and O15 · two browsers share a room and replay a confirmed match', async ({ page: a, browser }, info) => {
  test.setTimeout(150000)
  if (info.project.name !== 'computer') await required(a, 'inside')
  let offset = 0
  const server = await startRoomServer({ port: 0, delayMs: 100, now: () => Date.now() + offset })
  if (info.project.name !== 'computer') await orientation(a, 'landscape', 'required')
  const game = await localGame(a, 2, 'en', 0, 'http://127.0.0.1:' + server.port)
  const b = await browser.newPage()
  const both = (job: (page: Page) => Promise<unknown>) => Promise.all([job(a), job(b)])
  try {
    await keep(b, { language: 'en', flashSeen: true })
    await open(b, game.url)
    await send(b, 'skip')
    await both((page) => press(page, 'Multiplayer'))
    await a.locator('.choices button').filter({ hasText: 'Make a room' }).click()
    const heading = a.locator('.room h1')
    await expect(heading).toHaveText(/^[A-Z2-9]{4}$/)
    await settled(a)
    const code = (await heading.innerText()).trim()
    const boxes = () =>
      a.locator('.room header,.room h1').evaluateAll((els) =>
        els.flatMap((el) => {
          const { x, y } = el.getBoundingClientRect()
          return [x, y]
        }),
      )
    const before = await boxes()
    async function steady() {
      const after = await boxes()
      expect(after).toHaveLength(4)
      expect(Math.max(...after.map((value, index) => Math.abs(value - before[index]!)))).toBeLessThan(0.5)
    }
    const computer = info.project.name === 'computer'
    await b.locator('.choices button').filter({ hasText: 'Join a room' }).click()
    if (computer) {
      await both((page) => page.context().grantPermissions(['clipboard-read', 'clipboard-write']))
      await a.locator('.copy').click()
      await expect(a.locator('.copy')).toHaveAccessibleName('Copied')
      expect(await a.evaluate(() => navigator.clipboard.readText())).toBe(code)
      await steady()
      await b.evaluate((text) => navigator.clipboard.writeText('!01' + text.toLowerCase()), code)
      await press(b, 'Paste')
    } else await b.keyboard.type(code)
    await expect(a.locator('.room p')).toHaveText('0 of 2 ready')
    await steady()
    await press(a, 'Ready')
    await expect(a.locator('.room p')).toHaveText('1 of 2 ready')
    await steady()
    await press(a, 'Take Ready back')
    await expect(a.locator('.room p')).toHaveText('0 of 2 ready')
    await both((page) => press(page, 'Ready'))
    await expect(a.locator('.count')).toContainText('Starting in')
    await steady()
    await both((page) => screenIs(page, 'play'))
    if (!computer) {
      await hold(a, 'portrait')
      await expect(a.getByRole('alertdialog')).toBeVisible()
      await expect.poll(async () => (await players(b)).length).toBe(1)
      const playing = await b.evaluate(() => window['__automata'].state().tick)
      await expect.poll(() => b.evaluate(() => window['__automata'].state().tick)).toBeGreaterThan(playing + 5)
      await hold(a, 'landscape')
      await expect.poll(async () => (await players(b)).length).toBe(2)
      await leave(a)
      const back = a.getByRole('button', { name: 'Back to full screen' })
      await expect(back).toBeVisible()
      await expect.poll(async () => (await players(b)).length).toBe(1)
      const tick = () => b.evaluate(() => window['__automata'].state().tick)
      const heldAt = await tick()
      await expect.poll(tick).toBeGreaterThan(heldAt + 5)
      await hold(a, 'portrait')
      await expect(a.getByRole('alertdialog')).toBeVisible()
      await hold(a, 'landscape')
      await expect(back).toBeVisible()
      expect((await players(b)).length).toBe(1)
      await back.click()
      await expect.poll(async () => (await players(b)).length).toBe(2)
      return
    }
    const positions = await players(a)
    await both((page) =>
      page.evaluate(() => {
        window['__automata'].online.recordAt(600)
        window['__automata'].feedRuns([
          [60, [{ down: [], sticks: { move: [1, 0] } }]],
          [600, [{ down: [], sticks: {} }]],
        ])
      }),
    )
    await expect
      .poll(async () => (await players(a)).filter((one, index) => one.x > positions[index]!.x))
      .toHaveLength(2)
    await agree(a, b, 599)
    const files = await Promise.all(
      [a, b].map(async (page) => {
        expect(await page.evaluate(() => window['__automata'].online.rollbacks())).toBeGreaterThan(0)
        return page.evaluate(() => window['__automata'].online.recording())
      }),
    )
    expect(files[0]?.end.tick).toBe(600)
    expect(files[0]).toEqual(files[1])
    await b.evaluate(() => window['__automata'].online.nudge())
    await both(async (page) => {
      await expect(notice(page, 'onlineSplit')).toBeVisible()
      await expect(notice(page, 'onlineSplit').locator('button')).toHaveCount(0)
      await expect(notice(page, 'onlineTogether')).toBeVisible()
      await expect(notice(page, 'onlineSplit')).toHaveCount(0)
      await notice(page, 'onlineTogether').locator('button').click()
    })
    await agree(a, b, (await hash(a)).at(-1)!.tick)
    await b.context().setOffline(true)
    await expect(notice(a, 'onlineLostLine')).toBeVisible()
    await expect(notice(b, 'onlineYouLostLine')).toBeVisible()
    await notice(a, 'onlineLostLine').locator('button').click()
    const disconnectedAt = await a.evaluate(() => window['__automata'].state().tick)
    await a.waitForTimeout(5000)
    expect(await a.evaluate(() => window['__automata'].state().tick)).toBeGreaterThan(disconnectedAt)
    await b.context().setOffline(false)
    await expect(notice(a, 'onlineBack')).toBeVisible({ timeout: 12000 })
    await agree(a, b, (await hash(a)).at(-1)!.tick)
    await b.keyboard.press('Escape')
    await expect(b.locator('.match')).toContainText('The match keeps going.')
    const pausedAt = await b.evaluate(() => window['__automata'].state().tick)
    await expect.poll(() => b.evaluate(() => window['__automata'].state().tick)).toBeGreaterThan(pausedAt)
    await press(b, 'Leave room')
    await expect(notice(a, 'onlineLeft')).toBeVisible()
    await expect(notice(a, 'onlineLostLine')).toHaveCount(0)
    await notice(a, 'onlineLeft').locator('button').click()
    await b.locator('.choices button').filter({ hasText: 'Join a room' }).click()
    await b.keyboard.type(code)
    await screenIs(b, 'play')
    await b.context().setOffline(true)
    await expect(notice(a, 'onlineLostLine')).toBeVisible()
    await expect(notice(a, 'onlineWaitingFor')).toBeVisible()
    // Advance in increments shorter than the idle timeout, letting the keeper send between them.
    await expect
      .poll(
        async () => {
          offset += 1900
          await frames(a, 8)
          return notice(a, 'onlineLeft').isVisible()
        },
        { intervals: [0], timeout: 30000 },
      )
      .toBe(true)
    await expect(notice(a, 'onlineTooFew')).toBeVisible()
    await press(a, 'OK')
    await expect(heading).toHaveText(code)
    await expect(a.locator('.room .place:not(.open)')).toHaveCount(1)
    await expect(a.locator('.room .mine .pill')).toHaveText('You')
    await expect(a.locator('.room p')).toHaveText('Waiting for players…')
    await b.context().setOffline(false)
    await expect(notice(b, 'onlineCouldNotReturn')).toBeVisible({ timeout: 15000 })
    await press(b, 'Join a room')
    await expect(b.locator('.room h1')).toHaveText(code)
    await expect(a.locator('.room p')).toHaveText('0 of 2 ready')
    await replayRecording(files[0]!)
    await replayRecording(files[1]!)
  } finally {
    await b.close()
    await game.close()
    await server.close()
  }
})

test('O7 · full twelve-tick correction', async ({ page, game }, info) => {
  if (info.project.name !== 'computer') return
  await open(page, game, '?online-frame')
  const samples = await page.evaluate(() => (window as unknown as { onlineFrame(): Promise<number[]> }).onlineFrame())
  const worst = Math.max(...samples)
  const sorted = samples.toSorted((a, b) => a - b)
  const median = (sorted[9]! + sorted[10]!) / 2
  console.log(
    'O7 · 20 full corrections after four warmups, min / median / max in ms',
    sorted[0]!.toFixed(2),
    median.toFixed(2),
    worst.toFixed(2),
  )
  expect(worst).toBeLessThanOrEqual(4)
})

test('O3 · one grid accepts a pad, arrow keys, pointer and typing', async ({ page }) => {
  await padStandIn(page)
  const game = await localGame(page, 2, 'en', 2, 'http://127.0.0.1')
  try {
    await press(page, 'Multiplayer')
    await page.locator('.choices button').filter({ hasText: 'Join a room' }).click()
    const keys = page.locator('.keys button')
    await expect(keys).toHaveCount(33)
    expect(
      await keys.evaluateAll((buttons) =>
        buttons.every((button) => button.clientWidth >= 44 && button.clientHeight >= 44),
      ),
    ).toBe(true)
    await keys.nth(28).focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('.entry footer button').first()).toBeFocused()
    await keys.first().focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    await expect(keys.nth(8)).toBeFocused()
    await expect(keys.nth(8)).toHaveCSS('outline-offset', '-3px')
    await page.keyboard.press('Enter')
    await padPress(page, 15)
    await expect(keys.nth(9)).toBeFocused()
    await padPress(page, 0)
    await keys.nth(24).click()
    await expect(page.locator('.slots')).toHaveText('JK2')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('0o1i3')
    await expect(page.locator('.slots')).toHaveText('JK3')
    await page.keyboard.press('Escape')
    await expect(page.locator('.choices')).toBeVisible()
  } finally {
    await game.close()
  }
})

test('O12 · the sixth wrong code is refused', async ({ page }) => {
  const server = await startRoomServer({ port: 0 })
  const game = await localGame(page, 2, 'pt', 2, 'http://127.0.0.1:' + server.port)
  try {
    await press(page, 'Multijogador')
    await page.locator('.choices button').filter({ hasText: 'Entrar em uma sala' }).click()
    // oxlint-disable no-await-in-loop -- each refusal must be acknowledged before the next attempt
    for (let attempt = 1; attempt <= 6; attempt++) {
      await page.keyboard.type('ABCD')
      await expect(notice(page, attempt === 6 ? 'onlineTooManyTries' : 'onlineNoRoom')).toBeVisible()
      await press(page, 'Ok')
      await expect(page.locator('.slots')).toHaveText('')
    }
    // oxlint-enable no-await-in-loop
  } finally {
    await game.close()
    await server.close()
  }
})

test('O13 · single and local games never load room transports', async ({ page, game }) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await open(page, game)
  await send(page, 'skip')
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Single player|Multiplayer/ })).toHaveCount(0)
  const copy = await localGame(page)
  try {
    await press(page, 'Single player')
    await screenIs(page, 'play')
    expect(await players(page)).toHaveLength(1)
    await page.reload()
    await page.waitForFunction(() => window['__automata'].started)
    await send(page, 'skip')
    await press(page, 'Multiplayer')
    await expect(page.locator('.join')).toBeVisible()
    await expect(page.getByRole('button', { name: /room/i })).toHaveCount(0)
    expect(await page.evaluate(() => '__automataRooms' in window)).toBe(false)
    expect(requests.filter((url) => /colyseus|same-browser/i.test(url))).toEqual([])
  } finally {
    await copy.close()
  }
})

test('O12 · losing your connection replaces the wait for Player 2 without a player mark', async ({ page }) => {
  const game = await localGame(page, 2, 'en', 2, 'http://127.0.0.1')
  try {
    await board(page, 'onlineWaitingFor')
    await expect(notice(page, 'onlineWaitingFor').locator('.lbl .mark')).toHaveText('Player 2')
    await disconnect(page)
    await expect(notice(page, 'onlineYouLostLine')).toBeVisible()
    await expect(page.locator('.popup[data-notice="onlineYouLostLine"] .lbl .mark')).toHaveCount(0)
  } finally {
    await game.close()
  }
})

test('O4 · the online controls strip follows touch and keys in play', async ({ page }, info) => {
  if (info.project.name !== 'small-phone') return
  const game = await localGame(page, 2, 'en', 2, 'http://127.0.0.1')
  try {
    await board(page, 'onlineWaitingFor')
    const device = page.locator('.automata-controls-banner .slide[aria-current=true] .name')
    await expect(device).toContainText('Keys 1')
    await page.touchscreen.tap(10, 132)
    await expect(device).toContainText('Touch')
    await page.keyboard.press('ArrowRight')
    await expect(device).toContainText('Keys 1')
  } finally {
    await game.close()
  }
})

test('O12 · every notice fits at Bigger text in its longest language', async ({ browser }, info) => {
  test.setTimeout(150000)
  if (info.project.name !== 'small-phone') {
    const page = await browser.newPage()
    const game = await localGame(page, 2, 'en', 2, 'http://127.0.0.1')
    try {
      await board(page, 'onlineWrongVersion')
      const selector = '[data-notice="onlineWrongVersion"]'
      await expect(page.locator(selector)).toContainText(shellWords('en').onlineWrongVersion!)
      await picture(page, info.outputPath('update.png'), selector)
      if (info.project.name === 'tablet') {
        const { width, height } = page.viewportSize()!
        await page.setViewportSize({ width: height, height: width })
        await picture(page, info.outputPath('update-turned.png'), selector)
      }
    } finally {
      await game.close()
      await page.close()
    }
    return
  }
  const languages = six.map((language) => ({ language, words: shellWords(language) }))
  const notices = Object.keys(shellWords('en')).filter((name) => name.startsWith('online'))
  expect(notices).toHaveLength(17)
  let dialogs = 0
  // oxlint-disable no-await-in-loop -- measure one screen at a time on the same phone
  for (const pack of languages) {
    const selected = notices.filter((name) => {
      for (const { words } of languages) expect(words[name]).toBeTruthy()
      return languages.toSorted((a, b) => b.words[name]!.length - a.words[name]!.length)[0] === pack
    })
    if (!selected.length) continue
    const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true })
    const game = await localGame(page, 2, pack.language, 2, 'http://127.0.0.1')
    try {
      for (const name of selected) {
        await board(page, name)
        const selector = '[data-notice="' + name + '"]'
        const words = pack.words[name]!.replace('{code}', 'K7QM').replace(
          '{player}',
          pack.words['player']!.replace('{number}', '2'),
        )
        await expect(page.locator(selector)).toContainText(words)
        await picture(page, info.outputPath(name + '-' + pack.language + '.png'), selector)
        const popup = page.locator('.popup' + selector)
        if (await popup.count()) {
          if (pack.words[name]!.includes('{player}')) {
            const mark = popup.locator('.lbl .mark')
            await expect(mark.locator('svg')).toBeVisible()
            await expect(mark).toHaveCSS('display', 'inline')
            await expect(mark).toHaveCSS('font-weight', '700')
          }
          const busy = ['onlineWaitingFor', 'onlineSplit', 'onlineYouLostLine'].includes(name)
          await expect(popup.locator('button')).toHaveCount(busy ? 0 : 1)
          if (!busy) await popup.locator('button').click()
        } else {
          dialogs++
          if (name === 'onlineWaking' && pack.language === 'es') {
            const banner = page.locator('.automata-controls-banner')
            const choose = banner.locator('.paged .hint').filter({ hasText: 'Elegir' })
            await expect(choose).toBeVisible()
            await expect(banner.locator('.turn').last()).toBeDisabled()
            await page.setViewportSize({ width: 310, height: 640 })
            await expect(banner.locator('.paged .hint').filter({ hasText: 'Mover' })).toBeVisible()
            await expect(choose).toBeHidden()
            await banner.locator('.turn').last().click()
            await expect(choose.locator('kbd')).toHaveText('Enter')
            await expect(choose).toBeVisible()
            await hintsFit(page)
          }
          await page.setViewportSize({ width: 640, height: 360 })
          await expect(page.locator('.automata-shell')).toHaveCSS('height', '212px')
          await picture(page, info.outputPath(name + '-short.png'), selector)
          await page.setViewportSize({ width: 360, height: 640 })
        }
      }
    } finally {
      await game.close()
      await page.close()
    }
  }
  // oxlint-enable no-await-in-loop
  expect(dialogs).toBe(10)
})

test('C48: each room member sees only their own talk', async ({ page, browser }) => {
  const guest = await browser.newPage()
  const both = (job: (member: Page) => Promise<unknown>) => Promise.all([job(page), job(guest)])
  await both((member) =>
    member.addInitScript(() => {
      Object.assign(window, { pairTalk: true })
    }),
  )
  const server = await startRoomServer({ port: 0 })
  const game = await localGame(page, 2, 'en', 0, 'http://127.0.0.1:' + server.port)
  try {
    await keep(guest, { language: 'en', flashSeen: true })
    await open(guest, game.url)
    await send(guest, 'skip')
    await both((member) => press(member, 'Multiplayer'))
    await page.locator('.choices button').filter({ hasText: 'Make a room' }).click()
    const code = await page.locator('.room h1').innerText()
    await guest.locator('.choices button').filter({ hasText: 'Join a room' }).click()
    await guest.keyboard.type(code.trim())
    await expect(page.locator('.room p')).toHaveText('0 of 2 ready')
    await both((member) => press(member, 'Ready'))
    await both((member) => screenIs(member, 'play'))
    await expect(page.locator('.dialogue')).toContainText('The bridge')
    await expect(guest.locator('.dialogue')).toContainText('Bring bread')
    await guest.locator('.dialogue .next').click()
    await guest.locator('.dialogue .answers button').last().click()
    await expect(guest.locator('.dialogue')).toHaveCount(0)
    await expect(page.locator('.dialogue')).toContainText('The bridge')
    await agree(page, guest, 20)
  } finally {
    await guest.close()
    await game.close()
    await server.close()
  }
})
