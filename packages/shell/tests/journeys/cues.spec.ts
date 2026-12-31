// Cues in sight and sound, and menus read out loud. The browser's voice and its sounds are stood in for, so the test
// reads what was said, in which language, and which tones played.
import { devGame } from '../lib/live-game.ts'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkParts } from '../lib/access-parts.ts'
import { painted } from '../lib/select-contrast.ts'
import { ratio, toRgb } from '../lib/contrast.ts'
import type { Page } from '@playwright/test'
import {
  changeFile,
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
      await page.locator('[data-action=pause]').click()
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
  await page.locator('[data-action=pause]').click()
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
  await page.locator('[data-action=pause]').click()
  await expect(box).toHaveCount(0)
})

async function useKey(page: Page, key: string) {
  await page.keyboard.down(key)
  await frames(page, 4)
  await page.keyboard.up(key)
  await frames(page)
}

async function storyLine(page: Page) {
  await page.evaluate(() => window['__automata'].feedRuns([[1, [{ down: ['use'], sticks: {} }]]]))
  await expect(page.locator('.dialogue .next')).toBeFocused()
  await frames(page, 4)
}

for (const contrast of [0, 1])
  for (const level of [0, 1, 2]) {
    test(`C52 C57: subtitle sample, live words and choices at contrast ${contrast}, level ${level}`, async ({
      page,
      game,
    }) => {
      await standIns(page, {
        languagePicked: true,
        flashSeen: true,
        gpuNoted: true,
        contrast,
        subtitleSize: level,
        subtitleBackground: level,
      })
      await open(page, game, '?story')
      await page.evaluate(() => {
        for (const event of ['skip', 'settings', 'accessibility']) window['__automata'].send(event)
      })
      await openSection(page, 'Hearing and speech')
      const check = async () => {
        const caption = page.locator('.caption')
        await expect(caption).toBeVisible()
        await expect(caption).toHaveCSS(
          'background-color',
          ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.82)', 'rgb(0, 0, 0)'][Math.max(contrast, level)]!,
        )
        const size = await caption.evaluate(
          (node) =>
            parseFloat(getComputedStyle(node).fontSize) / parseFloat(getComputedStyle(node.parentElement!).fontSize),
        )
        expect(size).toBeCloseTo([0.85, 1, 1.2][level]!, 2)
        expect(await painted(caption)).toBeGreaterThanOrEqual(4.5)
      }
      await check()
      await checkParts(page, 'Hearing and speech')
      await page.evaluate(() => {
        for (const event of ['back', 'back', 'new-game']) window['__automata'].send(event)
      })
      await check()
      await storyLine(page)
      await expect(page.locator('.captions .caption')).toHaveCount(0)
      const box = page.locator('.dialogue')
      expect(await painted(box.locator('.items'))).toBeGreaterThanOrEqual(4.5)
      const behind = toRgb(await box.evaluate((node) => getComputedStyle(node).backgroundColor))
      const checkButton = async (index: number) => {
        const button = box.locator('button').nth(index)
        await expect(button).toHaveAccessibleName(/\S/)
        await expect(button).toBeFocused()
        const bounds = await button.boundingBox()
        expect(bounds!.height).toBeGreaterThanOrEqual(44)
        expect(bounds!.width).toBeGreaterThanOrEqual(44)
        const style = await button.evaluate((node) => {
          const css = getComputedStyle(node)
          return { ring: css.outlineColor, width: css.outlineWidth }
        })
        expect(parseFloat(style.width)).toBeGreaterThanOrEqual(2)
        expect(ratio(toRgb(style.ring), behind)).toBeGreaterThanOrEqual(3)
        expect(await painted(button)).toBeGreaterThanOrEqual(4.5)
      }
      await checkButton(0)
      await page.keyboard.press('Enter')
      const closed = box.locator('[aria-disabled=true]')
      await expect(closed).toBeFocused()
      expect(await closed.getAttribute('disabled')).toBeNull()
      await expect(closed).toHaveCSS('border-style', 'dashed')
      await checkButton(0)
      await page.keyboard.press('ArrowDown')
      await checkButton(1)
    })
  }

test('C45 C46 C49 C55: remapped use advances, Select stays away and only menus speak', async ({ page, served }) => {
  const copy = await framed(
    served.built,
    { controlsBanner: true },
    {
      actions: [
        { id: 'use', label: 'jump', kind: 'button', keys: ['KeyE'], pad: ['button:0'] },
        { id: 'select', label: 'goal', kind: 'button', keys: ['KeyI'], pad: ['button:8'] },
      ],
    },
  )
  try {
    changeFile(copy.dir, 'automata.json', (file) => ({
      ...file,
      content: [...(file.content as unknown[]), { id: 'pack', kind: 'select', path: 'pack.json' }],
    }))
    changeFile(copy.dir, 'screens/flow.json', (file) => {
      ;(file.screens as { play: { select: string } }).play.select = 'pack'
      return file
    })
    writeFileSync(
      join(copy.dir, 'pack.json'),
      JSON.stringify({
        id: 'pack',
        format: 1,
        kind: 'select',
        tabs: [{ type: 'inventory', id: 'bag', items: 'items' }],
      }),
    )
    await standIns(page, {
      narrate: true,
      narrateGame: false,
      subtitles: false,
      languagePicked: true,
      flashSeen: true,
      gpuNoted: true,
    })
    await open(page, copy.url, '?story&quiet')
    await expect(page.locator('[data-action=menu]')).toBeVisible()
    await page.waitForFunction(() => window['__automata'].state().tick > 12)
    await expect(page.locator('.caption')).toHaveCount(0)
    await useKey(page, 'e')
    await expect(page.locator('.dialogue .next')).toBeFocused()
    await expect(page.locator('[data-action=menu]')).toHaveCount(0)
    await useKey(page, 'i')
    await expect(page.locator('.game-screen')).toHaveCount(0)
    await expect(page.locator('.slide[aria-current=true]')).toContainText('Next')
    await useKey(page, 'e')
    await expect(page.locator('.slide[aria-current=true]')).toContainText('Choose')
    await expect.poll(() => lastSaid(page)).toContain('Buy bread. Not available')
    expect((await said(page)).map(([words]) => words)).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/Star caught|The bridge|Bring bread|Help the baker|^Goal$/)]),
    )
  } finally {
    await copy.close()
  }
})

test('C90 C91 C93: subtitles avoid pads and top chips and the phone speaker stays inline', async ({ page, game }) => {
  await standIns(page, { languagePicked: true, flashSeen: true, gpuNoted: true })
  await page.setViewportSize({ width: 1280, height: 720 })
  await open(page, game, '?story&touch')
  await page.evaluate(() => {
    for (const event of ['skip', 'new-game']) window['__automata'].send(event)
  })
  const caption = page.locator('.captions .caption')
  await expect(caption).toBeVisible()
  const clear = async () => {
    await frames(page, 5)
    return page.locator('.captions').evaluate((box) => {
      const rect = box.getBoundingClientRect()
      return Array.from(document.querySelectorAll('.hud .chip,.touch .pad')).every((node) => {
        const other = node.getBoundingClientRect()
        return (
          other.left >= rect.right ||
          other.right <= rect.left ||
          other.bottom + 7 <= rect.top ||
          other.top >= rect.bottom + 6
        )
      })
    })
  }
  expect(await clear()).toBe(true)
  const bottom = await caption.boundingBox()
  expect(bottom!.y + bottom!.height).toBeCloseTo(712, 0)
  await page.setViewportSize({ width: 640, height: 212 })
  expect(await clear()).toBe(true)
  await expect(caption).toBeVisible()
  await page.setViewportSize({ width: 640, height: 183 })
  await frames(page, 6)
  await expect(caption).toHaveCSS('font-size', '14.45px')
  await expect(caption).toBeHidden()
  await page.setViewportSize({ width: 360, height: 640 })
  await storyLine(page)
  const inline = await page.locator('.dialogue strong').evaluate((speaker) => {
    const range = document.createRange()
    range.selectNodeContents(speaker.parentElement!)
    const rects = Array.from(range.getClientRects())
    return rects.some(
      (rect) =>
        rect.left >= speaker.getBoundingClientRect().right - 1 &&
        Math.abs(rect.top - speaker.getBoundingClientRect().top) < 2,
    )
  })
  expect(inline).toBe(true)
})

test('C93: Small waits for space and returns at the same size when the box grows', async ({ page, game }) => {
  await standIns(page, {
    languagePicked: true,
    language: 'es',
    textSize: 2,
    subtitleSize: 0,
    flashSeen: true,
    gpuNoted: true,
  })
  await page.setViewportSize({ width: 640, height: 183 })
  await open(page, game, '?story&touch')
  await page.evaluate(() => {
    for (const event of ['skip', 'new-game']) window['__automata'].send(event)
  })
  const line = page.locator('.captions .caption')
  await expect(line).toHaveCount(1)
  await expect(line).toBeHidden()
  await page.setViewportSize({ width: 640, height: 480 })
  await expect(line).toBeVisible()
  expect(
    await line.evaluate(
      (node) =>
        parseFloat(getComputedStyle(node).fontSize) / parseFloat(getComputedStyle(node.parentElement!).fontSize),
    ),
  ).toBeCloseTo(0.85, 2)
})

test('CUT-41: HoldRing matches the hint ring', async ({ page }) => {
  const live = await devGame()
  try {
    // Writing HTML under Vite's watcher can reload the page during the SVG comparison.
    await page.route(live.url + 'rings.html', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<script type="module" src="/rings.ts"></script>' }),
    )
    writeFileSync(
      join(live.dir, 'rings.ts'),
      `
      import { mount } from 'svelte'
      import { HoldRing } from '@automataframework/shell/kit'
      import Ring from '../../../../src/action-hints/Ring.svelte'
      for (const share of [0, 0.5, 1]) {
        for (const component of [HoldRing, Ring]) {
          const target = document.createElement('div')
          target.className = 'ring-sample'
          document.body.append(target)
          mount(component, { target, props: { share, size: 34 } })
        }
      }
      `,
    )
    await page.goto(live.url + 'rings.html')
    const rings = await page.locator('.ring-sample svg').evaluateAll((nodes) => nodes.map((node) => node.outerHTML))
    expect(rings).toHaveLength(6)
    for (const [index, offset] of [88, 44, 0].entries()) {
      expect(rings[index * 2]).toBe(rings[index * 2 + 1])
      expect(rings[index * 2]).toContain(`stroke-dashoffset="${offset}"`)
    }
  } finally {
    await live.close()
  }
})

test('CUT-41: a skip clears only speech by the next frame', async ({ page, game }) => {
  await standIns(page, { captions: true, subtitles: true, languagePicked: true, flashSeen: true, gpuNoted: true })
  await open(page, game, '?story&feedback')
  await page.evaluate(() => {
    for (const event of ['skip', 'new-game']) window['__automata'].send(event)
  })
  await expect(page.locator('.caption').filter({ hasText: 'Stars: The bridge' })).toBeVisible()
  const caption = page.locator('.caption').filter({ hasText: 'Star caught' })
  await expect(caption).toBeVisible()
  const remaining = await page.evaluate(async () => {
    const { ownEvents } = window as unknown as { ownEvents: { emit(name: string, items: unknown[]): void } }
    ownEvents.emit('feedback', [{ type: 'hud', name: 'sequences.skipped' }])
    await new Promise(requestAnimationFrame)
    return Array.from(document.querySelectorAll('.caption'), (node) => node.textContent)
  })
  expect(remaining).toEqual([expect.stringContaining('Star caught')])
  await expect(caption).toBeVisible()
})
