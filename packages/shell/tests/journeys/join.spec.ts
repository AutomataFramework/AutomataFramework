import { replayLocal } from '../lib/local-replay.ts'
import { test, expect, players, frames, screenIs } from '../lib/fixture.ts'
import { localGame, pad, stationary, fits } from '../lib/local-game.ts'
import { send } from '../lib/notice-page.ts'
import { closeSix, shellWords } from '../lib/six-languages.ts'
test.afterAll(closeSix)
test('Join, play, change places and lose a pad', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { localRecording: {} })
  })
  const game = await localGame(page)
  try {
    await page.getByRole('button', { name: 'Multiplayer' }).click()
    const steady = await stationary(page)
    await pad(page, 0)
    await pad(page, 1)
    await page.keyboard.press('Escape')
    await pad(page, 0, 'back')
    await steady()
    await page.keyboard.press('Space')
    await pad(page, 0)
    await pad(page, 1)
    await expect(page.locator('.count')).toContainText('Starting')
    await steady()
    await screenIs(page, 'play')
    await expect(page.locator('.popup')).toContainText('Player 2')
    await expect(page.locator('.hud .mark')).toHaveCount(3)
    const slide = page.locator('.slide[aria-current=true]')
    async function moveOnly(index: number) {
      const positions = async () => (await players(page)).map((body) => body.x)
      const before = await positions()
      if (index === 0) await page.keyboard.down('ArrowRight')
      else await pad(page, index - 1, 'right')
      await page.waitForTimeout(500)
      const first = await positions()
      await expect(slide.locator('.mark')).toHaveText('Player ' + (index + 1))
      await expect(slide).toContainText(index === 0 ? 'Keys 1' : 'Gamepad ' + index)
      await page.waitForTimeout(3000)
      const later = await positions()
      if (index === 0) await page.keyboard.up('ArrowRight')
      else await pad(page, index - 1, 'stop')
      for (const place of [0, 1, 2]) {
        if (place === index) {
          expect(first[place]).toBeGreaterThan(before[place]!)
          expect(later[place]).toBeGreaterThan(first[place]!)
        } else {
          expect(first[place]).toBe(before[place])
          expect(later[place]).toBe(before[place])
        }
      }
    }
    await moveOnly(0)
    await moveOnly(1)
    await moveOnly(2)
    await page.keyboard.press('Escape')
    await page.locator('.players').click()
    await pad(page, 2)
    await pad(page, 3)
    await expect(page.locator('.join small')).toHaveText('The game is full.')
    await page.keyboard.down('Space')
    await expect(page.locator('.rails')).toBeVisible()
    await expect(page.locator('.place.open')).toHaveCount(1)
    await page.keyboard.up('Space')
    await page.locator('.resume').click()
    await frames(page, 6)
    expect(
      await page.evaluate(() =>
        (window['__automata'].state() as unknown as { players: { id: number }[] }).players.map((one) => one.id),
      ),
    ).toEqual([1, 2, 3])
    await replayLocal(page)
    await pad(page, 0, 'disconnect')
    await expect(page.locator('.resume')).toHaveText('Resume without Player 2')
    await page.locator('.resume').click()
    await screenIs(page, 'play')
    await expect.poll(async () => (await players(page)).length).toBe(2)
  } finally {
    await game.close()
  }
})
test('An unseated gamepad can take over below the minimum', async ({ page }) => {
  const game = await localGame(page, 3)
  try {
    await send(page, 'new-game')
    await pad(page, 0)
    await pad(page, 0)
    await page.keyboard.press('f')
    await page.keyboard.press('f')
    await page.keyboard.press('Space')
    await screenIs(page, 'play')
    await pad(page, 0, 'disconnect')
    const resume = page.locator('.resume')
    await expect(resume).toBeDisabled()
    const colours = await resume.evaluate((button) => {
      const probe = document.createElement('span')
      button.append(probe)
      const colour = (value: string) => {
        probe.style.color = value
        return getComputedStyle(probe).color
      }
      const result = {
        dimmed: colour('color-mix(in srgb, var(--primary) 60%, var(--page))'),
        words: colour('var(--primary-words)'),
        secondary: colour('var(--button)'),
      }
      probe.remove()
      return result
    })
    await expect(resume).toHaveCSS('background-color', colours.dimmed)
    await expect(resume).toHaveCSS('color', colours.words)
    expect(colours.dimmed).not.toBe(colours.secondary)
    await expect(page.locator('.join p')).toHaveText('Too few players')
    const steady = await stationary(page)
    await pad(page, 1)
    await steady()
    await expect(resume).toBeEnabled()
    await expect(resume).not.toHaveCSS('background-color', colours.dimmed)
    await resume.click()
    await screenIs(page, 'play')
    await expect.poll(async () => (await players(page)).length).toBe(3)
  } finally {
    await game.close()
  }
})
for (const language of ['en', 'es', 'pt', 'ja', 'ko', 'zh'])
  test('Bigger text in ' + language, async ({ page }) => {
    const game = await localGame(page, 1, language, 2)
    try {
      await send(page, 'new-game')
      await page.keyboard.press('f')
      await fits(page)
      await page.keyboard.press('f')
      await page.keyboard.press('Space')
      await screenIs(page, 'play')
      await expect(page.locator('.popup .mark')).toHaveText(shellWords(language).player!.replace('{number}', '2'))
      await page.locator('.popup .close').click()
      await send(page, 'pause')
      await fits(page)
      await page.locator('.players').click()
      await fits(page)
      await page.setViewportSize({ width: 640, height: 360 })
      await frames(page, 4)
      await expect(page.locator('.place .device').first()).toBeHidden()
      await fits(page)
    } finally {
      await game.close()
    }
  })

test('Continue matches a saved pad before filling the first gap and sitting out the third player', async ({ page }) => {
  const game = await localGame(page)
  try {
    await send(page, 'new-game')
    await pad(page, 0)
    await pad(page, 1)
    await page.keyboard.press('Space')
    await pad(page, 0)
    await pad(page, 1)
    await screenIs(page, 'play')
    await send(page, 'pause')
    await send(page, 'save-slot-1')
    await send(page, 'main-menu')
    await send(page, 'continue')
    await page.locator('button.item.save.primary').click()
    await expect(page.locator('.place').filter({ hasText: 'Take it' })).toHaveCount(3)
    const steady = await stationary(page)
    await pad(page, 0)
    await expect(page.locator('.place').nth(1)).toContainText('Gamepad 1')
    await page.keyboard.press('f')
    await expect(page.locator('.place').first()).toContainText('Keys 2')
    await pad(page, 0)
    await page.keyboard.press('f')
    await expect(page.locator('.place').nth(2)).toContainText('Sits out')
    await steady()
    await screenIs(page, 'play')
    await expect.poll(async () => (await players(page)).length).toBe(2)
  } finally {
    await game.close()
  }
})

test('A touch joins, readies, hints on an open place and holds to leave', async ({ page }) => {
  const game = await localGame(page)
  try {
    await send(page, 'new-game')
    const place = page.locator('.place').nth(1)
    const steady = await stationary(page)
    const tap = async () => {
      await place.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 1 })
      await place.dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 1 })
    }
    if (await page.evaluate(() => 'ontouchstart' in window)) {
      await place.tap()
      await place.tap()
      await page.locator('.place').last().tap()
    } else {
      await tap()
      await tap()
      await page.locator('.place').last().dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 1 })
    }
    await expect(page.locator('.join p')).toContainText('Connect a gamepad')
    await steady()
    await expect(page.locator('.join p')).toHaveText('1 of 2 ready')
    await page.keyboard.press('f')
    await expect(page.locator('.place.open')).toHaveCount(1)
    await expect(page.locator('.place.open')).toHaveAccessibleName('Tap to join')
    await place.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 1 })
    await expect(place).toContainText('Leaving')
    await expect(place).toContainText('Tap to join')
    await place.dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 1 })
    await steady()
    await pad(page, 3, 'back')
    await screenIs(page, 'menu')
  } finally {
    await game.close()
  }
})

test('C48 C102: one couch box moves from P1 to P2', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { pairTalk: true })
  })
  const game = await localGame(page)
  try {
    await page.getByRole('button', { name: 'Multiplayer' }).click()
    await pad(page, 0)
    await page.keyboard.press('Space')
    await pad(page, 0)
    await screenIs(page, 'play')
    const box = page.locator('.dialogue')
    await expect(box.locator('.mark')).toHaveText('Player 1')
    await box.locator('.next').click()
    await box.locator('.answers button').last().click()
    await expect(box.locator('.mark')).toHaveText('Player 2')
    await expect(box).toContainText('Bring bread')
  } finally {
    await game.close()
  }
})
