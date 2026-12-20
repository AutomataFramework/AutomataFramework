// Cues in sight and sound, and menus read out loud. The browser's voice and its sounds are stood in for, so the test
// reads what was said, in which language, and which tones played.
import type { Page } from '@playwright/test'
import {
  expect,
  open,
  openSection,
  screenIs,
  test,
  walkTo,
  framed,
  padStandIn,
  padPress,
  frames,
} from '../lib/fixture.ts'

/** Starts the page with these settings kept, and with a stand-in voice and stand-in tones that write down what they do. */
async function standIns(page: Page, settings: Record<string, unknown>): Promise<void> {
  await page.addInitScript((kept) => {
    localStorage.setItem('automata:test-game:settings', JSON.stringify(kept))
    const said: [string, string][] = []
    const tones: number[] = []
    Object.assign(window, { said, tones })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak: (line: SpeechSynthesisUtterance) => {
          said.push([line.text, line.lang])
          queueMicrotask(() => line.dispatchEvent(new Event('end')))
        },
        cancel: () => {},
      },
    })
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (this: OscillatorNode, when?: number) {
      tones.push(Math.round(this.frequency.value))
      return start.call(this, when)
    }
  }, settings)
}
const said = (page: Page): Promise<[string, string][]> =>
  page.evaluate(() => (window as unknown as { said: [string, string][] }).said)
const tones = (page: Page): Promise<number[]> => page.evaluate(() => (window as unknown as { tones: number[] }).tones)
const lastSaid = async (page: Page): Promise<string> => (await said(page)).at(-1)?.[0] ?? ''

test('with Read menus out loud, each screen title and each part with the focus is said, in the language chosen', async ({
  page,
  game,
}) => {
  await standIns(page, { narrate: true })
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'the focus is walked by keys on the computer')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await expect.poll(() => lastSaid(page)).toBe('Test Game. New game')
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => lastSaid(page)).toBe('Settings')
  await page.keyboard.press('Enter')
  await screenIs(page, 'settings')
  await expect.poll(() => lastSaid(page)).toMatch(/^Settings\. Language/)

  // A switch says whether it is on; in Spanish, everything is said in Spanish.
  await page.evaluate(() => window['__automata'].send('language'))
  await screenIs(page, 'language')
  await page.getByRole('radio', { name: 'Español' }).press('Enter')
  // "Keep it?" is said whole, its count with it, in the language picked; Enter keeps it (step 7).
  await expect.poll(() => lastSaid(page)).toMatch(/^¿Seguir en Español\? 10 segundos\. .*Seguir en Español$/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('radio', { name: 'Español' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowDown')
  await expect.poll(async () => (await said(page)).at(-1)).toEqual(['Español, elegido', 'es'])
  await page.keyboard.press('Escape')
  await screenIs(page, 'settings')
  await expect.poll(() => lastSaid(page)).toMatch(/^Ajustes\./)

  // Off: nothing more is said.
  await page.evaluate(() => {
    const a = window['__automata']
    a.send('accessibility')
  })
  await screenIs(page, 'accessibility')
  await openSection(page, 'Oído y voz')
  await page.getByRole('switch', { name: /^Leer los menús en voz alta/ }).press('Enter')
  const count = (await said(page)).length
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(400)
  expect((await said(page)).length).toBe(count)
})

// A focus can land before a new screen's first frame (seen in the merge queue for #248, 2026-12-16): the screen's
// title goes with that focus, and is never said alone after it, over what the player did next.
test('a part focused before a new screen draws its first frame is said with the title, and the title not again', async ({
  page,
  game,
}) => {
  await standIns(page, { narrate: true })
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'the focus is walked by keys on the computer')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await page.evaluate(() => window['__automata'].send('settings'))
  await screenIs(page, 'settings')
  // In one task, a microtask at a time: the language screen opens and Español takes the focus before any frame.
  const focused = await page.evaluate(async () => {
    window['__automata'].send('language')
    for (let waits = 0; waits < 50; waits += 1) {
      const radio = [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((one) =>
        one.textContent?.includes('Español'),
      )
      if (radio) {
        radio.focus()
        return true
      }
      // oxlint-disable-next-line no-await-in-loop -- one microtask at a time, so no frame comes between
      await Promise.resolve()
    }
    return false
  })
  expect(focused).toBe(true)
  // Long past the title's own 250 ms wait: the last thing said is still the focused part, with its screen's title.
  await page.waitForTimeout(600)
  expect(await said(page)).toContainEqual(['Language. Español', 'en'])
  expect(await lastSaid(page)).toBe('Language. Español')
})

// The same morning's other half: the key that comes before that frame presses the part the player focused, not the
// screen's first part (the screen's own focus stands aside).
test('Enter on a part focused before a new screen draws its first frame presses that part', async ({ page, game }) => {
  await standIns(page, { narrate: true })
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'the focus is walked by keys on the computer')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await page.evaluate(() => window['__automata'].send('settings'))
  await screenIs(page, 'settings')
  // Frames are held, so the language screen opens, Español takes the focus and Enter comes, all before its first frame.
  const focused = await page.evaluate(async () => {
    const held = new Map<number, FrameRequestCallback>()
    let ids = 0
    const kept = { request: window.requestAnimationFrame, cancel: window.cancelAnimationFrame, held }
    Object.assign(window, { framesKept: kept })
    window.requestAnimationFrame = (callback) => (held.set((ids += 1), callback), ids)
    window.cancelAnimationFrame = (id) => void held.delete(id)
    window['__automata'].send('language')
    for (let waits = 0; waits < 50; waits += 1) {
      const radio = [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((one) =>
        one.textContent?.includes('Español'),
      )
      if (radio) return (radio.focus(), true)
      // oxlint-disable-next-line no-await-in-loop -- one microtask at a time, so no frame comes between
      await Promise.resolve()
    }
    return false
  })
  expect(focused).toBe(true)
  await page.keyboard.press('Enter')
  await page.evaluate(() => {
    type Kept = { request: typeof requestAnimationFrame; cancel: typeof cancelAnimationFrame }
    const kept = (window as unknown as { framesKept: Kept & { held: Map<number, FrameRequestCallback> } }).framesKept
    window.requestAnimationFrame = kept.request
    window.cancelAnimationFrame = kept.cancel
    for (const callback of kept.held.values()) requestAnimationFrame(callback)
  })
  // Español was pressed: "Keep it?" asks, in Spanish.
  await expect.poll(() => lastSaid(page)).toMatch(/^¿Seguir en Español\? 10 segundos\. .*Seguir en Español$/)
})

test('a caught star is shown as words, played as a sound and said, each only when it is turned on', async ({
  page,
  game,
}) => {
  await standIns(page, { captions: true, soundCues: true, narrate: true })
  await open(page, game)
  await page.evaluate(() => {
    const a = window['__automata']
    a.send('skip')
    a.send('new-game')
  })
  await screenIs(page, 'play')
  const before = (await tones(page)).length
  await walkTo(page, 300, 160)
  await expect(page.getByRole('status').getByText('Star caught')).toBeVisible()
  await expect.poll(async () => (await tones(page)).slice(before)).toEqual(expect.arrayContaining([523, 784]))
  await expect.poll(() => lastSaid(page)).toBe('Star caught')
  // The words go after a few seconds.
  await expect(page.getByRole('status').getByText('Star caught')).toBeHidden({ timeout: 8000 })
})

test('with every cue turned off, a caught star shows no words, plays no sound and says nothing', async ({
  page,
  game,
}) => {
  await standIns(page, {})
  await open(page, game)
  await page.evaluate(() => {
    const a = window['__automata']
    a.send('skip')
    a.send('new-game')
  })
  await screenIs(page, 'play')
  await walkTo(page, 300, 160)
  await page.waitForFunction(() => (window['__automata'].state().game as unknown as { score: number }).score >= 1)
  await page.waitForTimeout(300)
  await expect(page.getByRole('status').getByText('Star caught')).toHaveCount(0)
  expect(await tones(page)).toEqual([])
  expect(await said(page)).toEqual([])
})

test('with Helper sounds, moving along a screen by keys ticks, a press plays its note, and Back plays its own', async ({
  page,
  game,
}) => {
  await standIns(page, { soundCues: true })
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'the focus is walked by keys on the computer')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => tones(page)).toContain(660)
  await page.keyboard.press('Enter')
  await screenIs(page, 'settings')
  await expect.poll(() => tones(page)).toContain(880)
  await page.keyboard.press('Escape')
  await expect.poll(() => tones(page)).toContain(440)
})

for (const way of ['Space', 'Enter', 'pad', 'touch'] as const) {
  test(`C44 C82 story commands by ${way}`, async ({ page, served }, info) => {
    const copy = await framed(
      served.built,
      { controlsBanner: true },
      {
        actions: [
          { id: 'use', label: 'jump', kind: 'button', keys: [way === 'Enter' ? 'Enter' : 'Space'], pad: ['button:0'] },
        ],
      },
    )
    try {
      await standIns(page, { languagePicked: true, flashSeen: true, gpuNoted: true, narrateGame: true })
      if (way === 'pad') await padStandIn(page)
      await open(page, copy.url, '?story')
      const box = page.locator('.dialogue')
      await expect(page.locator('.caption')).toContainText('Stars: The bridge')
      await expect
        .poll(() => said(page).then((lines) => lines.filter(([text]) => text.startsWith('Stars: The bridge')).length))
        .toBe(1)
      const press = async () => {
        if (way === 'pad') return padPress(page, 0)
        const key = way === 'touch' ? 'Space' : way
        await page.keyboard.down(key)
        await frames(page, 5)
        await page.keyboard.up(key)
        await frames(page, 3)
      }
      await press()
      await expect(box.locator('.next')).toBeFocused()
      await expect(page.locator('.touch .pad')).toHaveCount(0)
      if (way === 'touch' && info.project.use.hasTouch) await box.locator('strong').tap()
      else await press()
      const closed = box.locator('[aria-disabled=true]')
      await expect(closed).toBeFocused()
      await expect(closed).toContainText('Not available')
      expect(
        await page.evaluate(
          () =>
            (window['__automata'].state().game as unknown as { talks: { open: Record<number, { line: number }> } })
              .talks.open[0]?.line,
        ),
      ).toBe(1)
      await page.locator('.pausebtn').click()
      await expect(box).toHaveCount(0)
      await page.evaluate(() => window['__automata'].send('resume'))
      await expect(closed).toBeFocused()
      await press()
      await expect(closed).toBeFocused()
      if (way === 'pad') await padPress(page, 13)
      else await page.keyboard.press('ArrowDown')
      await expect(box.locator('button').last()).toBeFocused()
      if (way === 'touch' && info.project.use.hasTouch) await box.locator('button').last().tap()
      else await press()
      await expect(box).toHaveCount(0)
    } finally {
      await copy.close()
    }
  })
}

test('C51 C86 C99: game speech reads the speaker once and subtitles survive a ten second pause', async ({
  page,
  game,
}) => {
  await standIns(page, { captions: true, languagePicked: true, flashSeen: true, gpuNoted: true })
  await open(page, game, '?story')
  await page.evaluate(() => {
    for (const event of ['skip', 'settings', 'accessibility']) window['__automata'].send(event)
  })
  await openSection(page, 'Hearing and speech')
  const narration = page.getByRole('switch', { name: /^Read game text out loud/ })
  await narration.click()
  await expect(narration).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('.caption')).toContainText('Guide: This is how')
  await page.evaluate(() => {
    for (const event of ['back', 'back', 'new-game']) window['__automata'].send(event)
  })
  const speech = page.locator('.caption').filter({ hasText: 'Stars: The bridge' })
  const caption = page.locator('.caption').filter({ hasText: 'Star caught' })
  await expect(speech).toBeVisible()
  await expect(caption).toContainText('←')
  await page.locator('.pausebtn').click()
  await expect(speech).toHaveCount(0)
  const tick = () => page.evaluate(() => window['__automata'].state().tick)
  const paused = await tick()
  await page.waitForTimeout(10000)
  expect(await tick()).toBe(paused)
  await expect(caption).toBeVisible()
  await page.evaluate(() => window['__automata'].send('resume'))
  await expect(speech).toBeVisible()
  expect((await said(page)).filter(([text]) => text.startsWith('Stars: The bridge'))).toHaveLength(1)
  await expect(speech).toHaveCount(0, { timeout: 9000 })
  await expect(caption).toHaveCount(0)
})

test('C84 C94: right stick scrolls the short dialogue without moving choices or Pause', async ({ page, game }) => {
  await page.setViewportSize({ width: 640, height: 183 })
  await standIns(page, { languagePicked: true, flashSeen: true, gpuNoted: true, textSize: 2, language: 'es' })
  await padStandIn(page)
  await open(page, game, '?story&long')
  await page.evaluate(() => {
    const api = window['__automata']
    api.send('skip')
    api.send('new-game')
  })
  await screenIs(page, 'play')
  await page.evaluate(() =>
    window['__automata'].feedRuns([
      [1, [{ down: ['use'], sticks: {} }]],
      [1, [{ down: [], sticks: {}, commands: [{ name: 'talk.next' }] }]],
    ]),
  )
  const box = page.locator('.dialogue')
  await expect(box.locator('button')).toHaveCount(2)
  await expect(page.locator('.hud .slot .chip')).toHaveCount(0)
  const button = box.locator('button').first()
  const before = await button.boundingBox()
  expect(before!.height).toBeGreaterThanOrEqual(44)
  await page.evaluate(() => Object.assign(navigator.getGamepads()[0]!.axes, { 3: 1 }))
  await expect
    .poll(() =>
      box
        .locator('.items')
        .first()
        .evaluate((node) => node.scrollTop),
    )
    .toBeGreaterThan(0)
  await page.evaluate(() => Object.assign(navigator.getGamepads()[0]!.axes, { 3: 0 }))
  expect(await button.boundingBox()).toEqual(before)
  await page.locator('.pausebtn').click()
  await expect(box).toHaveCount(0)
})
