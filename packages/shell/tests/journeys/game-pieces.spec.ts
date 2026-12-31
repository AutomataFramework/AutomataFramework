import type { Page } from '@playwright/test'
import { changeFile, expect, frames, open, padStandIn, screenIs, test } from '../lib/fixture.ts'
import { begin, pieces, reach, send, tick } from '../lib/game-pieces.ts'
import { builtWithSix, closeSix, shellWords, six } from '../lib/six-languages.ts'

test.afterAll(closeSix)
const screen = (page: Page) => page.evaluate(() => window['__automata'].screen())
const opacity = (page: Page) =>
  page.evaluate(() => Number(document.querySelector<HTMLElement>('.level-fade')?.style.opacity ?? 0))
const pads = (page: Page) =>
  page
    .locator('.touch .pad')
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON() as DOMRect))

for (const motion of [0, 1, 2]) {
  test(`A30: fade holds on pause and covers the swap, motion ${motion}`, async ({ page, served }) => {
    const copy = await pieces(served.built, 12, false)
    try {
      await begin(page, copy.url, { motion })
      await reach(page, 42)
      expect(await tick(page)).toBe(42)
      const held = await opacity(page)
      expect(held).toBeCloseTo([2 / 3, 1 / 6, 0][motion]!)
      await page.keyboard.press('Escape')
      await page.clock.runFor(700)
      expect(await tick(page)).toBe(42)
      expect(await opacity(page)).toBe(held)
      await send(page, 'back')
      await reach(page, 51)
      expect(await opacity(page)).toBe(motion === 2 ? 0 : 1)
      await reach(page, 72)
      expect(await opacity(page)).toBe(0)
    } finally {
      await copy.close()
    }
  })
}

for (const [language, gameSpeed] of [
  ['en', 100],
  ['es', 50],
] as const) {
  test(`A31, A32: one live sign for 180 ticks at ${gameSpeed}%, clear of both control groups`, async ({
    page,
    served,
  }) => {
    const copy = await pieces(served.built)
    try {
      await begin(page, copy.url, { language, gameSpeed, textSize: 2 })
      await reach(page, 89, gameSpeed)
      const home = await pads(page)
      expect(home).toHaveLength(3)
      const sign = page.locator('[role=status] button[data-part=caption]')
      await expect(sign).toHaveCount(0)
      const before = await page.evaluate(() => performance.now())
      await reach(page, 90, gameSpeed)
      await expect(sign).toHaveCount(1)
      await expect(sign).toContainText(language === 'es' ? 'Letrero' : 'Sign')
      await expect(sign).toContainText(language === 'es' ? 'El puente' : 'The bridge')
      await sign.evaluate((node) => {
        const changes: string[] = []
        new MutationObserver(() => changes.push(node.textContent ?? '')).observe(node, {
          childList: true,
          characterData: true,
          subtree: true,
        })
        Object.assign(window, { changes })
      })
      await reach(page, 269, gameSpeed)
      await page.evaluate(() => document.getAnimations().forEach((move) => move.finish()))
      const box = await sign.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
      for (const pad of await pads(page)) {
        expect(Math.min(pad.width, pad.height)).toBeGreaterThanOrEqual(44)
        if (page.viewportSize()!.width <= 520) expect(pad.top - box.bottom).toBeGreaterThanOrEqual(12)
        else
          expect(pad.bottom <= box.top - 7.9 || pad.right <= box.left - 7.9 || pad.left >= box.right + 7.9).toBe(true)
      }
      expect(await page.evaluate(() => (window as unknown as { changes: string[] }).changes)).toEqual([])
      await reach(page, 270, gameSpeed)
      expect(await tick(page)).toBe(270)
      expect(Math.abs((await page.evaluate(() => performance.now())) - before - 300000 / gameSpeed)).toBeLessThan(80)
      await expect(sign).toHaveCount(0)
      await page.evaluate(() => document.getAnimations().forEach((move) => move.finish()))
      expect(await pads(page)).toEqual(home)
    } finally {
      await copy.close()
    }
  })
}

for (const language of six) {
  test(`A33: Lose reads the three deaths in ${language}`, async ({ page }) => {
    const copy = await pieces((await builtWithSix()).built, 1)
    try {
      await begin(page, copy.url, { language })
      await reach(page, 60)
      expect(await screen(page)).toBe('lose')
      const text = page.locator('.screen p.text')
      await expect(text).toHaveText(shellWords(language)['deaths']!.replace('{count}', '3'))
      await expect(text.locator('b')).toHaveText('3')
    } finally {
      await copy.close()
    }
  })
}

async function hold(page: Page, button: number, pressed: boolean) {
  await page.evaluate(
    ([index, on]) => {
      const { buttons } = (window as unknown as { __pad: Gamepad })['__pad']
      Object.assign(buttons[index]!, { pressed: on, value: Number(on) })
    },
    [button, pressed] as const,
  )
  await page.clock.runFor(48)
}

async function credits(page: Page) {
  await send(page, 'win')
  await send(page, 'credits')
  await page.clock.runFor(640)
  expect(await screen(page)).toBe('credits')
}
async function speed(page: Page) {
  const position = () =>
    page.locator('.credits-roll').evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).m42)
  const from = await position()
  await page.clock.runFor(320)
  return (from - (await position())) / 0.32
}

test('A34: Enter and Use quadruple travel, Escape leaves and the last line sends done', async ({ page, served }) => {
  const copy = await pieces(served.built)
  try {
    await begin(page, copy.url, { textSize: 2 })
    await credits(page)
    await expect(page.locator('.screen .back')).toBeVisible()
    expect(await speed(page)).toBeCloseTo(52, 1)
    await page.locator('.screen .back').focus()
    await page.keyboard.down('Enter')
    await expect(page.locator('.credits-hint kbd')).toHaveText('Enter')
    expect(await speed(page)).toBeCloseTo(208, 1)
    await page.keyboard.up('Enter')
    await page.keyboard.press('Escape')
    expect(await screen(page)).toBe('win')
    await credits(page)
    await page.keyboard.down('e')
    expect(await speed(page)).toBeCloseTo(208, 1)
    await page.clock.runFor(6000)
    expect(await screen(page)).toBe('menu')
  } finally {
    await copy.close()
  }
})

test('A34: pad A holds, B leaves, a finger holds and Back is always there in a short box', async ({ page, served }) => {
  const copy = await pieces(served.built)
  try {
    await page.setViewportSize({ width: 640, height: 183 })
    await padStandIn(page)
    await begin(page, copy.url, { textSize: 2, language: 'es' })
    await credits(page)
    await page.locator('.back').focus()
    await hold(page, 0, true)
    await expect(page.locator('.credits-hint [role=img]')).toBeVisible()
    expect(await speed(page)).toBeCloseTo(208, 1)
    await hold(page, 0, false)
    await hold(page, 2, true)
    expect(await speed(page)).toBeCloseTo(208, 1)
    await hold(page, 2, false)
    await hold(page, 1, true)
    await hold(page, 1, false)
    expect(await screen(page)).toBe('win')
    await credits(page)
    const list = page.locator('.screen .items')
    await list.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 4 })
    await expect(page.locator('.credits-hint > svg')).toBeVisible()
    expect(await speed(page)).toBeCloseTo(208, 1)
    await list.dispatchEvent('pointercancel', { pointerType: 'touch', pointerId: 4 })
    expect(await speed(page)).toBeCloseTo(52, 1)
    await page.clock.resume()
    const back = page.locator('.screen .back')
    if (await page.evaluate(() => 'ontouchstart' in window)) await back.tap()
    else await back.click()
    expect(await screen(page)).toBe('win')
  } finally {
    await copy.close()
  }
})

for (const motion of [1, 2])
  test(`A34: still credits have Back and no hint, motion ${motion}`, async ({ page, served }) => {
    const copy = await pieces(served.built)
    try {
      await begin(page, copy.url, { motion })
      await credits(page)
      await expect(page.locator('.credit')).toHaveCount(3)
      await expect(page.locator('.credits-roll,.credits-hint')).toHaveCount(0)
      await expect(page.locator('.screen .back')).toBeVisible()
      await page.keyboard.press('Escape')
      expect(await screen(page)).toBe('win')
    } finally {
      await copy.close()
    }
  })

for (const motion of [0, 1, 2])
  test(`A35: resume holds ticks, can pause again and replays exactly, motion ${motion}`, async ({ page, served }) => {
    const copy = await pieces(served.built, 1)
    try {
      await begin(page, copy.url, { motion })
      await page.keyboard.press('Escape')
      const frozen = await tick(page)
      await send(page, 'resume')
      const card = page.locator('.resume-count')
      if (motion !== 2) {
        await page.clock.runFor(160)
        if (motion === 0) {
          const ring = await card
            .locator('circle')
            .last()
            .evaluate((arc) => {
              const box = arc.closest('svg')!.parentElement!.getBoundingClientRect()
              const circle = arc.getBoundingClientRect()
              const edge = parseFloat(getComputedStyle(arc).strokeWidth) / 2
              return (
                Math.min(
                  circle.left - box.left,
                  circle.top - box.top,
                  box.right - circle.right,
                  box.bottom - circle.bottom,
                ) - edge
              )
            })
          expect(ring).toBeGreaterThanOrEqual(0)
        }
        await page.keyboard.press('Escape')
        expect(await screen(page)).toBe('pause')
        await expect(card).toHaveCount(0)
        await send(page, 'resume')
        const step = motion === 0 ? 1000 : 400
        for (const number of [3, 2, 1]) {
          // oxlint-disable-next-line no-await-in-loop -- check each interval before advancing
          await page.clock.runFor(step - 32)
          // oxlint-disable-next-line no-await-in-loop
          await expect(card.locator('span')).toHaveText(String(number))
          // oxlint-disable-next-line no-await-in-loop
          await expect(page.getByRole('status').filter({ hasText: `Resuming in ${number}` })).toHaveCount(1)
          // oxlint-disable-next-line no-await-in-loop
          await expect(card.locator('circle')).toHaveCount(motion === 0 ? 2 : 0)
          // oxlint-disable-next-line no-await-in-loop
          expect(await tick(page)).toBe(frozen)
          // oxlint-disable-next-line no-await-in-loop
          await page.clock.runFor(32)
        }
      } else await expect(card).toHaveCount(0)
      await page.clock.runFor(64)
      expect(await tick(page)).toBeGreaterThan(frozen)
      await reach(page, 60)
      const hash = await page.evaluate(() => window['__automata'].hash())
      await send(page, 'watch-replay')
      await send(page, 'resume')
      await page.clock.runFor(1300)
      await expect(card).toHaveCount(0)
      expect(
        await page.evaluate(() => (window['__automata'] as unknown as { replay(): { same: boolean } }).replay().same),
      ).toBe(true)
      expect(await page.evaluate(() => window['__automata'].hash())).toBe(hash)
    } finally {
      await copy.close()
    }
  })

for (const height of [183, 212]) {
  test(`A32: at 640 by ${height} the short sign fits between unmoved controls`, async ({ page, served }) => {
    const copy = await pieces(served.built)
    try {
      await page.setViewportSize({ width: 640, height })
      await begin(page, copy.url, { language: 'es', textSize: 2 })
      const home = await pads(page)
      await reach(page, 110)
      const sign = page.locator('.signpost')
      await expect(sign.locator('svg:first-child')).toBeHidden()
      await expect(sign.locator('svg:last-of-type')).toBeVisible()
      const box = await sign.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect)
      expect(await pads(page)).toEqual(home)
      expect(box.left).toBeGreaterThanOrEqual(home[0]!.right + 8)
      expect(box.right).toBeLessThanOrEqual(Math.min(...home.slice(1).map((pad) => pad.left)) - 8)
      expect(box.bottom).toBeLessThanOrEqual(height)
      const chips = await page
        .locator('.hud .chip')
        .evaluateAll((nodes) => Math.max(...nodes.map((node) => node.getBoundingClientRect().bottom)))
      expect(box.top).toBeGreaterThanOrEqual(chips)
    } finally {
      await copy.close()
    }
  })
}

test('A35: the same seeded round has the same hash without the count', async ({ browser, served }) => {
  async function play(count: boolean) {
    const page = await browser.newPage()
    const copy = await pieces(served.built, 1, count)
    try {
      // The menu can prepare the first round before New game. Fix its seed before loading the page.
      await page.clock.setFixedTime(new Date('2026-01-01T00:00:00Z'))
      await open(page, copy.url, '?pieces')
      await page.evaluate(() => {
        const game = window['__automata']
        game.send('skip')
        game.send('new-game')
        game.send('pause')
        game.send('resume')
      })
      await frames(page, 4)
      expect((await tick(page)) === 0).toBe(count)
      await screenIs(page, 'lose')
      return await page.evaluate(() => window['__automata'].hash())
    } finally {
      await page.close()
      await copy.close()
    }
  }
  expect(await play(true)).toBe(await play(false))
})

for (const [feature, at] of [
  ['level-fade', 42],
  ['signpost', 110],
] as const) {
  test(`A30, A31: losing during a ${feature} leaves no round feedback behind Lose`, async ({ page, served }) => {
    const copy = await pieces(served.built)
    try {
      await begin(page, copy.url)
      await reach(page, at)
      await expect(page.locator('.' + feature)).toHaveCount(1)
      await send(page, 'lose')
      expect(await screen(page)).toBe('lose')
      await expect(page.locator('.level-fade,.signpost')).toHaveCount(0)
    } finally {
      await copy.close()
    }
  })

  test(`A30, A31: replay shows ${feature} at Normal and clears it on seek and close`, async ({ page, served }) => {
    const copy = await pieces(served.built, 3)
    try {
      await begin(page, copy.url)
      await reach(page, 180)
      expect(await screen(page)).toBe('lose')
      await send(page, 'watch-replay')
      await reach(page, at)
      await expect(page.getByRole('radio', { name: 'Normal' })).toBeChecked()
      const overlay = page.locator('.' + feature)
      await expect(overlay).toBeVisible()

      // Seek inside the same event's lifetime. Its tick alone cannot distinguish a jump from ordinary play.
      const line = await page.getByRole('slider', { name: 'Replay' }).boundingBox()
      if (!line) throw new Error('Expected the replay slider')
      const target = at + 10
      await page.mouse.click(line.x + 12 + ((line.width - 24) * target) / 180, line.y + line.height / 2)
      expect(Math.abs((await tick(page)) - target)).toBeLessThanOrEqual(2)
      await page.clock.runFor(32)
      await expect(overlay).toHaveCount(0)

      await page.keyboard.press('ArrowLeft')
      await reach(page, at)
      await expect(overlay).toBeVisible()
      await page.keyboard.press('Escape')
      expect(await screen(page)).toBe('lose')
      await expect(overlay).toHaveCount(0)
    } finally {
      await copy.close()
    }
  })
}

test('A31: pause and resume keep one live sign, leaving for the menu removes it', async ({ page, served }) => {
  const copy = await pieces(served.built, 12, false)
  try {
    await begin(page, copy.url)
    await reach(page, 110)
    const sign = page.locator('.signpost')
    const original = await sign.elementHandle()
    await sign.evaluate((node) => {
      const updates: string[] = []
      new MutationObserver(() => updates.push(node.textContent ?? '')).observe(node.parentElement!, {
        childList: true,
        subtree: true,
        characterData: true,
      })
      Object.assign(window, { updates })
    })
    await send(page, 'pause')
    await page.clock.runFor(500)
    await expect(sign).toHaveCount(1)
    await send(page, 'resume')
    await page.clock.runFor(64)
    expect(await original!.evaluate((node) => node.isConnected)).toBe(true)
    expect(await page.evaluate(() => (window as unknown as { updates: string[] }).updates)).toEqual([])
    await send(page, 'pause')
    await send(page, 'main-menu')
    await send(page, 'ask-yes')
    expect(await screen(page)).toBe('menu')
    await expect(sign).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

test('A31: loading an earlier save inside the same sign window clears the abandoned sign', async ({ page, served }) => {
  const copy = await pieces(served.built, 12, false)
  try {
    await begin(page, copy.url)
    await reach(page, 110)
    await send(page, 'pause')
    await send(page, 'save-slot-1')
    await send(page, 'resume')
    await reach(page, 140)
    await send(page, 'pause')
    await expect(page.locator('.signpost')).toHaveCount(1)
    await send(page, 'load')
    await expect(page.locator('.signpost')).toHaveCount(0)
    await send(page, 'slot-1')
    await send(page, 'ask-yes')
    await expect.poll(() => screen(page)).toBe('play')
    await page.clock.runFor(32)
    expect(await tick(page)).toBeGreaterThanOrEqual(110)
    expect(await tick(page)).toBeLessThan(140)
    await expect(page.locator('.signpost')).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

test('A31: starting over from Pause clears a sign whose start is tick zero', async ({ page, served }) => {
  const copy = await pieces(served.built)
  try {
    changeFile(copy.dir, 'screens/flow.json', (file) => {
      const { pause } = file['screens'] as { pause: { on: Record<string, string> } }
      pause.on['new-game'] = 'play'
      return file
    })
    await begin(page, copy.url, {}, true)
    await expect(page.locator('.signpost')).toHaveCount(1)
    await send(page, 'pause')
    await send(page, 'new-game')
    expect(await tick(page)).toBe(0)
    await expect(page.locator('.signpost')).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

test('A32: a floating stick follows the thumb while a sign holds its home higher', async ({ page, served }) => {
  const copy = await pieces(served.built)
  try {
    changeFile(copy.dir, 'config/controls.json', (file) => ({ ...file, touchStick: 'floating' }))
    await page.setViewportSize({ width: 360, height: 640 })
    await begin(page, copy.url)
    const home = (await pads(page))[0]!
    await reach(page, 110)
    const settle = () => page.evaluate(() => document.getAnimations().forEach((move) => move.finish()))
    await settle()
    const raised = (await pads(page))[0]!
    expect(raised.top).toBeLessThan(home.top)
    const finger = { pointerId: 5, pointerType: 'touch', clientX: 90, clientY: 360 }
    await page.locator('.hud').dispatchEvent('pointerdown', finger)
    await page.clock.runFor(32)
    const floating = (await pads(page))[0]!
    expect(floating.left + floating.width / 2).toBeCloseTo(finger.clientX, 0)
    expect(floating.top + floating.height / 2).toBeCloseTo(finger.clientY, 0)
    await page.locator('.hud').dispatchEvent('pointerup', finger)
    await page.clock.runFor(400)
    await settle()
    expect((await pads(page))[0]!.top).toBeCloseTo(raised.top, 0)

    // A late sign resize can arrive while the stick is still near the finger on its way home.
    await page.locator('.hud').dispatchEvent('pointerdown', finger)
    await page.locator('.hud').dispatchEvent('pointerup', finger)
    await page.locator('.signpost').evaluate(
      (sign) =>
        new Promise<void>((done) => {
          const observer = new ResizeObserver(() => {
            observer.disconnect()
            done()
          })
          observer.observe(sign)
          sign.style.height = `${sign.getBoundingClientRect().height + 12}px`
        }),
    )
    await page.clock.runFor(400)
    await settle()
    expect((await pads(page))[0]!.top).toBeCloseTo(raised.top - 12, 0)
  } finally {
    await copy.close()
  }
})

for (const key of ['Escape', 'B', 'Start', 'browser Back']) {
  test(`A35: ${key} on Pause starts the countdown before play steps`, async ({ page, served }) => {
    const copy = await pieces(served.built)
    try {
      await padStandIn(page)
      await begin(page, copy.url)
      await page.keyboard.press('Escape')
      expect(await screen(page)).toBe('pause')
      const frozen = await tick(page)
      if (key === 'Escape') await page.keyboard.press(key)
      else if (key === 'browser Back') await page.goBack()
      else {
        const button = key === 'B' ? 1 : 9
        await hold(page, button, true)
        await hold(page, button, false)
      }
      const number = page.locator('.resume-count span')
      await expect(number).toHaveText('3')
      // Render the first frame past one second (the last frame before it is at 992 ms).
      await page.clock.runFor(1024)
      await expect(number).toHaveText('2')
      await page.clock.runFor(1776)
      await expect(number).toHaveText('1')
      expect(await tick(page)).toBe(frozen)
      await page.clock.runFor(300)
      expect(await tick(page)).toBeGreaterThan(frozen)
      await expect(number).toHaveCount(0)
    } finally {
      await copy.close()
    }
  })
}

test('A34: the second connected pad speeds up credits even without a text scale', async ({ page, served }) => {
  const copy = await pieces(served.built)
  try {
    await begin(page, copy.url)
    await credits(page)
    await page.locator('.credits-roll').evaluate((node) => node.style.setProperty('--ts', 'initial'))
    expect(await speed(page)).toBeCloseTo(40, 1)
    await page.evaluate(() => {
      const gamepads = [false, true].map((pressed, index) => ({
        id: 'pad ' + index,
        index,
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        timestamp: 0,
        buttons: Array.from({ length: 17 }, (_, button) => ({
          pressed: pressed && button === 0,
          touched: false,
          value: Number(pressed && button === 0),
        })),
      }))
      Object.defineProperty(navigator, 'getGamepads', { value: () => gamepads })
    })
    expect(await speed(page)).toBeCloseTo(160, 1)
  } finally {
    await copy.close()
  }
})
