// Step 10a, criteria 9 to 11: a thing you can use. The test game's chest (and, by its test switch, a sign and a box
// right by it) asks for a hint on every tick the square is in reach; the shell draws a marker over the thing and the
// thing's actions as buttons by the right thumb. Built and shot on the small phone first (touch is first class).
import { writeFileSync } from 'node:fs'
import { checkBoard } from '../lib/hint-layout.ts'
import type { Page } from '@playwright/test'
import {
  changeFile,
  expect,
  frames,
  open,
  ownCopy,
  padHold,
  padPress,
  padStandIn,
  pressBy,
  backBy,
  screenIs,
  test,
} from '../lib/fixture.ts'

/** The test game's `use` and `next`: no standing touch button, since on touch the bar is their button. */
const useAndNext = [
  { id: 'use', label: 'use', kind: 'button', keys: ['KeyE'], pad: ['button:2'], touch: false },
  { id: 'next', label: 'next', kind: 'button', keys: ['Tab'], pad: ['button:5'], touch: false },
]

/** A copy of the test game with `use` and `next` in its controls file. */
async function withUse(built: string) {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'config/controls.json', (file) => ({
    ...file,
    actions: [...(file['actions'] as unknown[]), ...useAndNext],
  }))
  return copy
}

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)

/** Waits until the game has stepped `n` more ticks. */
const ticks = (page: Page, n: number): Promise<unknown> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) => page.waitForFunction(([f, m]) => window['__automata'].state().tick >= f + m, [from, n] as const))

/**
 * A finger held on a point of the picture, for `count` ticks: the square walks to it. Waits until the walk is over, as
 * fed ticks take the place of every control while they play (a pad button pressed then is never read).
 */
async function walk(page: Page, x: number, y: number, count: number): Promise<void> {
  await page.evaluate(
    ([px, py, n]) => window['__automata'].feedRuns([[n, [{ down: ['pointer'], sticks: { pointer: [px, py] } }]]]),
    [x, y, count] as const,
  )
  await ticks(page, count + 1)
}

/** What the test game's things have had done to them, in order ("chest:look"). */
const used = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window['__automata'].state().game as unknown as { used?: string[] }).used ?? [])

async function play(page: Page, url: string, query: string): Promise<void> {
  await open(page, url, query)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await frames(page, 4)
}

test('10a criterion 9: standing by the chest, its marker and its button show; a tap does it; walking away removes both', async ({
  page,
  served,
}) => {
  const copy = await withUse(served.built)
  try {
    await play(page, copy.url, '?things=1')
    const marker = page.locator('.automata-shell .action-hints .marker')
    const look = page
      .locator('.automata-shell .action-hints:not(.measure)')
      .getByRole('button', { name: 'Look', exact: true })
    // Only the hidden touch measure can remain outside reach.
    const hints = page.locator('.automata-shell .action-hints:not(.measure)')
    await expect(hints).toHaveCount(0)
    // The chest stands at 200, 178; the square walks there.
    await walk(page, 200, 178, 60)
    await expect(marker).toHaveCount(1)
    await expect(look).toBeVisible()
    if (test.info().project.name === 'small-phone') await look.tap()
    else await look.click()
    await expect.poll(() => used(page)).toEqual(['chest:look'])
    await walk(page, 40, 60, 90)
    await expect(marker).toHaveCount(0)
    await expect(look).toHaveCount(0)
    await expect(hints).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

/** The chest's seven actions, as the test game names them and as the buttons read them in English. */
const seven = [
  ['look', 'Look'],
  ['open', 'Open'],
  ['lock', 'Lock'],
  ['push', 'Push'],
  ['paint', 'Paint'],
  ['nameIt', 'Name it'],
  ['break', 'Break'],
] as const

/** Waits out a tap's presses: at most one `next` (down a tick, up a tick) for each of the seven, then a little. */
const settled = (page: Page): Promise<unknown> => ticks(page, 2 * seven.length + 4)

const bar = (page: Page) => page.locator('.automata-shell .action-hints .bar')
/** A button the bar shows now (one in a group not shown is hidden from a person, so not found). */
const button = (page: Page, word: string) =>
  bar(page).getByRole('button', { name: word === 'Open' ? 'Hold Open' : word, exact: true })

/** Does the lit action by `use`, held for "Open" until it is done, then lights the next by `next`. */
async function allByControl(page: Page, down: (on: boolean, control: 'use' | 'next') => Promise<void>) {
  // oxlint-disable no-await-in-loop -- one action after another, each done before the next is lit
  for (const [index, [action, word]] of seven.entries()) {
    await expect(bar(page).locator('.act.lit')).toContainText(word)
    await down(true, 'use')
    if (action === 'open') await expect.poll(() => used(page)).toContain('chest:open')
    await down(false, 'use')
    await expect.poll(() => used(page)).toHaveLength(index + 1)
    await down(true, 'next')
    await down(false, 'next')
  }
  // oxlint-enable no-await-in-loop
}

/** Does each action by its own button: a tap, or a finger held on "Open"; "..." or Next shows a group not shown. */
async function allByButton(page: Page, touch: boolean) {
  // oxlint-disable no-await-in-loop -- one action after another, each done before the next button is found
  for (const [index, [action, word]] of seven.entries()) {
    const one = button(page, word)
    for (let tries = 0; tries < seven.length && !(await one.isVisible()); tries++) {
      if (touch) await bar(page).getByRole('button', { name: 'More', exact: true }).tap()
      else await bar(page).getByRole('button', { name: /Next/ }).click()
      await settled(page)
    }
    if (action === 'open') {
      const box = await one.boundingBox()
      if (!box) throw new Error('"Hold Open" has no box')
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await expect.poll(() => used(page)).toContain('chest:open')
      await page.mouse.up()
    } else if (touch) await one.tap()
    else await one.click()
    await expect.poll(() => used(page)).toHaveLength(index + 1)
    expect((await used(page)).at(-1)).toBe(`chest:${action}`)
  }
  // oxlint-enable no-await-in-loop
}

const ways = ['keys', 'pad', 'buttons'] as const

for (const way of ways)
  test(`10a criterion 10a: every one of the chest's seven actions is done by ${way}`, async ({ page, served }) => {
    const copy = await withUse(served.built)
    try {
      if (way === 'pad') await padStandIn(page)
      await play(page, copy.url, '?things=7')
      await walk(page, 200, 178, 60)
      await expect(bar(page).locator('.act.lit')).toBeVisible()
      if (way === 'keys')
        await allByControl(page, async (on, control) => {
          const key = control === 'use' ? 'KeyE' : 'Tab'
          await (on ? page.keyboard.down(key) : page.keyboard.up(key))
          await frames(page, 3)
        })
      else if (way === 'pad') await allByControl(page, (on, control) => padHold(page, control === 'use' ? 2 : 5, on))
      else await allByButton(page, test.info().project.name !== 'computer')
      expect(await used(page)).toEqual(seven.map(([action]) => `chest:${action}`))
      if (way === 'keys') {
        // Tab is the game's only in play: on the pause screen it still moves the focus from button to button.
        await send(page, 'pause')
        await screenIs(page, 'pause')
        await page.getByRole('button', { name: 'Resume', exact: true }).focus()
        await page.keyboard.press('Tab')
        await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeFocused()
      }
    } finally {
      await copy.close()
    }
  })

const markers = (page: Page) => page.locator('.automata-shell .action-hints .marker')
const ring = (page: Page, name: string) =>
  page.locator('.automata-shell .action-hints:not(.measure)').getByRole('button', { name, exact: true })
/** The thing the buttons are for now: the bar names it. */
const barThing = (page: Page) => bar(page).getAttribute('aria-label')

for (const way of ways)
  test(`10a criterion 10b: two and three things right by each other, reached by ${way}`, async ({ page, served }) => {
    const copy = await withUse(served.built)
    try {
      if (way === 'pad') await padStandIn(page)
      const touch = way === 'buttons'
      /** A tap on a touch screen, a click with a mouse. */
      const press = (part: ReturnType<typeof button>) =>
        test.info().project.name === 'computer' ? part.click() : part.tap()
      const next = async (): Promise<void> => {
        if (way === 'keys') await page.keyboard.press('Tab')
        else if (way === 'pad') await padPress(page, 5)
      }
      await play(page, copy.url, '?things=1&near=2')
      await walk(page, 200, 178, 60)
      // The nearer thing (the chest) is first: its marker filled, its buttons shown, a hollow ring on the sign.
      await expect(markers(page)).toHaveCount(2)
      await expect(page.locator('.automata-shell .action-hints .marker.lit')).toHaveCount(1)
      await expect.poll(() => barThing(page)).toBe('Chest')
      // Drawn for keys and a pad (the computer), the ring carries "Hold" and the Next key; drawn for touch, neither.
      const touchView = (await page.locator('.automata-shell .action-hints.hint-touch').count()) > 0
      await expect(page.locator('.automata-shell .action-hints .hop')).toHaveCount(touchView ? 0 : 1)
      // The sign is reached: by Next past the chest's one action, or by a tap on its ring.
      if (touch) await press(ring(page, 'Sign'))
      else await next()
      await expect.poll(() => barThing(page)).toBe('Sign')
      // An action is done to the sign, not the chest.
      if (touch) await press(button(page, 'Read'))
      else if (way === 'keys') await page.keyboard.press('KeyE')
      else await padPress(page, 2)
      await expect.poll(() => used(page)).toEqual(['sign:read'])
      // Walking on to the right, the chest drops out of reach: its marker goes on the next frame.
      await walk(page, 252, 178, 40)
      await expect(markers(page)).toHaveCount(1)
      await expect.poll(() => barThing(page)).toBe('Sign')
    } finally {
      await copy.close()
    }
  })

test('10a criterion 10b: with three things a tap on the third ring reaches it', async ({ page, served }) => {
  const copy = await withUse(served.built)
  try {
    await play(page, copy.url, '?things=1&near=3')
    await walk(page, 200, 178, 60)
    await expect(markers(page)).toHaveCount(3)
    await expect.poll(() => barThing(page)).toBe('Chest')
    if (test.info().project.name === 'computer') await ring(page, 'Box').click()
    else await ring(page, 'Box').tap()
    await expect.poll(() => barThing(page)).toBe('Box')
  } finally {
    await copy.close()
  }
})

test('10a criterion 10b: holding Next jumps to the next thing from any action; a ring fills while it is held', async ({
  page,
  served,
}) => {
  test.skip(test.info().project.name !== 'computer', 'keys and the Hold chip: the computer profile')
  const copy = await withUse(served.built)
  try {
    await play(page, copy.url, '?things=3&near=2')
    await walk(page, 200, 178, 60)
    await expect.poll(() => barThing(page)).toBe('Chest')
    // Down lights the chest's second action; held past nextHoldTicks (24) it jumps to the sign's first.
    await page.keyboard.down('Tab')
    await ticks(page, 10)
    const filling = page.locator('.automata-shell .action-hints .marker:not(.lit) circle').nth(1)
    expect(Number(await filling.getAttribute('stroke-dashoffset'))).toBeLessThan(88)
    await ticks(page, 20)
    await page.keyboard.up('Tab')
    await expect.poll(() => barThing(page)).toBe('Sign')
    await expect(bar(page).locator('.act.lit')).toContainText('Read')
  } finally {
    await copy.close()
  }
})

test('10a criterion 11: holding Use fills the ring on "Open"; letting go early empties it and the chest stays shut', async ({
  page,
  served,
}) => {
  const copy = await withUse(served.built)
  try {
    await play(page, copy.url, '?things=3')
    await walk(page, 200, 178, 60)
    await page.keyboard.press('Tab')
    await expect(bar(page).locator('.act.lit')).toContainText('Open')
    const fill = bar(page).locator('.act.lit .ringed circle').nth(1)
    await expect.poll(async () => Number(await fill.getAttribute('stroke-dashoffset'))).toBe(88)
    await page.keyboard.down('KeyE')
    await ticks(page, 12)
    await expect.poll(async () => Number(await fill.getAttribute('stroke-dashoffset'))).toBeLessThan(88)
    await page.keyboard.up('KeyE')
    await expect.poll(async () => Number(await fill.getAttribute('stroke-dashoffset'))).toBe(88)
    expect(await used(page)).toEqual([])
    // Held the whole 30 ticks, it opens.
    await page.keyboard.down('KeyE')
    await expect.poll(() => used(page)).toEqual(['chest:open'])
    await page.keyboard.up('KeyE')
  } finally {
    await copy.close()
  }
})

type Replay = { tick: number; first: number; last: number; same: boolean | null }
const replay = (page: Page): Promise<Replay | null> =>
  page.evaluate(() => (window['__automata'] as unknown as { replay(): Replay | null }).replay())

test("10a criteria 9 and 10a: a round played by touch in the 212 px box replays in the computer's box to the same hash, with no hint drawn", async ({
  page,
  served,
}) => {
  test.skip(test.info().project.name !== 'small-phone', 'touch: the small phone, turned sideways')
  const copy = await withUse(served.built)
  try {
    // A phone on its side: 640 by 360, whose safe box is 212 px tall above the browser's bars in the 10c journeys.
    await page.setViewportSize({ width: 640, height: 360 })
    await play(page, copy.url, '?things=7&seconds=5')
    await walk(page, 200, 178, 60)
    // Taps on the buttons: each is Next presses, then Use, recorded as any key would be.
    for (const word of ['Lock', 'Push', 'Look']) {
      const one = button(page, word)
      // oxlint-disable-next-line no-await-in-loop -- one tap after another, each done before the next
      for (let tries = 0; tries < seven.length && !(await one.isVisible()); tries++) {
        // oxlint-disable-next-line no-await-in-loop
        await bar(page).getByRole('button', { name: 'More', exact: true }).tap()
        // oxlint-disable-next-line no-await-in-loop
        await settled(page)
      }
      // oxlint-disable-next-line no-await-in-loop
      await one.tap()
      // oxlint-disable-next-line no-await-in-loop
      await expect.poll(() => used(page)).toContain(`chest:${word.toLowerCase()}`)
    }
    await expect.poll(() => page.evaluate(() => window['__automata'].screen())).not.toBe('play')
    const ended = await page.evaluate(() => window['__automata'].hash())
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.getByRole('button', { name: 'Watch the replay' }).tap()
    await expect(page.locator('.replay-bar')).toBeVisible()
    await frames(page, 30)
    // The hints are the game's own, asked again in the replay, but the shell draws none of them there.
    await expect(markers(page)).toHaveCount(0)
    await expect(page.locator('.automata-shell .action-hints .act')).toHaveCount(0)
    await expect.poll(async () => (await replay(page))?.same ?? null, { timeout: 20_000 }).toBe(true)
    expect(await page.evaluate(() => window['__automata'].hash())).toBe(ended)
  } finally {
    await copy.close()
  }
})

test('10a criterion 10b: a save and a load with the second thing lit keep it lit', async ({ page, served }) => {
  const way = test.info().project.name === 'computer' ? 'keys' : 'touch'
  const copy = await withUse(served.built)
  try {
    await play(page, copy.url, '?things=1&near=2')
    await walk(page, 200, 178, 60)
    await expect.poll(() => barThing(page)).toBe('Chest')
    if (way === 'keys') await page.keyboard.press('Tab')
    else await ring(page, 'Sign').tap()
    await expect.poll(() => barThing(page)).toBe('Sign')
    await send(page, 'pause')
    await screenIs(page, 'pause')
    await pressBy(page, way, 'Save')
    await screenIs(page, 'save')
    await pressBy(page, way, 'Save 1')
    await expect(page.locator('.automata-shell').getByText('Empty')).toHaveCount(2)
    await backBy(page, way)
    await screenIs(page, 'pause')
    await pressBy(page, way, 'Resume')
    await screenIs(page, 'play')
    // Next past the sign's two actions: the light goes round to the chest, then the save is loaded.
    if (way === 'keys') {
      await page.keyboard.press('Tab')
      await ticks(page, 2)
      await page.keyboard.press('Tab')
    } else await ring(page, 'Chest').tap()
    await expect.poll(() => barThing(page)).toBe('Chest')
    await send(page, 'pause')
    await screenIs(page, 'pause')
    await pressBy(page, way, 'Load')
    await screenIs(page, 'saves')
    await pressBy(page, way, 'Save 1')
    await pressBy(page, way, /^Load$/)
    await screenIs(page, 'play')
    await expect.poll(() => barThing(page)).toBe('Sign')
    await expect(page.locator('.automata-shell .action-hints .marker.lit')).toHaveCount(1)
  } finally {
    await copy.close()
  }
})

/** Kept settings for the test game, as a person left them, before the page opens. */
const keepSettings = (page: Page, settings: Record<string, unknown>): Promise<unknown> =>
  page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), settings)
const heard = (page: Page) => page.locator('.automata-shell .hint-words[aria-live]')

for (const [language, chest, lit] of [
  ['en', 'Chest: Look, Open, Lock', 'Open'],
  ['es', 'Cofre: Mirar, Abrir, Cerrar con llave', 'Abrir'],
] as const)
  test(`10a criterion 9: a screen reader hears the thing and its actions once, then the lit one when it changes (${language})`, async ({
    page,
    served,
  }) => {
    const copy = await withUse(served.built)
    try {
      await keepSettings(page, { language, languagePicked: true })
      await play(page, copy.url, '?things=3')
      // The live region is in the page, empty, before the first hint, so its first words are read when they come.
      await expect(heard(page)).toHaveCount(1)
      await expect(heard(page)).toHaveText('')
      await walk(page, 200, 178, 60)
      await expect(heard(page)).toHaveText(chest)
      // Said once: standing still, the words do not change again (a polite live region reads each change).
      const changes = await page.evaluate(
        () =>
          new Promise<number>((done) => {
            let count = 0
            const spoken = document.querySelector('.automata-shell .hint-words[aria-live]') as Element
            const watcher = new MutationObserver((seen) => (count += seen.length))
            watcher.observe(spoken, { childList: true, characterData: true, subtree: true })
            setTimeout(() => (watcher.disconnect(), done(count)), 600)
          }),
      )
      expect(changes).toBe(0)
      await page.keyboard.press('Tab')
      await expect(heard(page)).toHaveText(lit)
    } finally {
      await copy.close()
    }
  })

test('10a criteria 10 and 10b: with two things in reach Tab inside the chest is heard as one word, and onto the sign as its name', async ({
  page,
  served,
}) => {
  const copy = await withUse(served.built)
  try {
    await play(page, copy.url, '?things=3&near=2')
    await walk(page, 200, 178, 60)
    await expect(heard(page)).toHaveText('Chest: Look, Open, Lock')
    // One region only: the words are said once.
    await expect(page.locator('.automata-shell [aria-live]').filter({ hasText: 'Chest' })).toHaveCount(1)
    // A tick between presses, so each Tab is read as its own tap.
    await page.keyboard.press('Tab')
    await expect(heard(page)).toHaveText('Open')
    await ticks(page, 2)
    await page.keyboard.press('Tab')
    await expect(heard(page)).toHaveText('Lock')
    await ticks(page, 2)
    await page.keyboard.press('Tab')
    await expect(heard(page)).toHaveText('Sign: Read, Turn it')
  } finally {
    await copy.close()
  }
})

test('10a edge case: leaving the page half way through a hold empties the ring and leaves the chest shut', async ({
  page,
  served,
}) => {
  const copy = await withUse(served.built)
  try {
    await play(page, copy.url, '?things=3')
    await walk(page, 200, 178, 60)
    await page.keyboard.press('Tab')
    const fill = bar(page).locator('.act.lit .ringed circle').nth(1)
    await page.keyboard.down('KeyE')
    await ticks(page, 15)
    await expect.poll(async () => Number(await fill.getAttribute('stroke-dashoffset'))).toBeLessThan(88)
    // The person leaves: the page is hidden (the game pauses), the key is let go while away, and the page shows again.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.keyboard.up('KeyE')
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await send(page, 'resume')
    await screenIs(page, 'play')
    await ticks(page, 4)
    await expect.poll(async () => Number(await fill.getAttribute('stroke-dashoffset'))).toBe(88)
    expect(await used(page)).toEqual([])
  } finally {
    await copy.close()
  }
})

test('10a criterion 11: with Less motion on the ring still fills, and nothing else on the bar moves', async ({
  page,
  served,
}) => {
  const copy = await withUse(served.built)
  try {
    await keepSettings(page, { motion: 2 })
    await play(page, copy.url, '?things=3')
    await walk(page, 200, 178, 60)
    await page.keyboard.press('Tab')
    await expect(bar(page).locator('.act.lit')).toContainText('Open')
    const fill = bar(page).locator('.act.lit .ringed circle').nth(1)
    await page.keyboard.down('KeyE')
    await ticks(page, 12)
    await expect.poll(async () => Number(await fill.getAttribute('stroke-dashoffset'))).toBeLessThan(88)
    const moving = await page.evaluate(() => {
      const hints = document.querySelector('.automata-shell .action-hints:not(.measure)') as HTMLElement
      const parts = [hints, ...hints.querySelectorAll<HTMLElement>('*')]
      return {
        animations: hints.getAnimations({ subtree: true }).length,
        transitions: parts.filter((part) =>
          getComputedStyle(part)
            .transitionDuration.split(',')
            .some((t) => t.trim() !== '0s'),
        ).length,
      }
    })
    expect(moving).toEqual({ animations: 0, transitions: 0 })
    await page.keyboard.up('KeyE')
  } finally {
    await copy.close()
  }
})

/** What a measure finds wrong: a box outside the safe box, two boxes that meet, a word cut short. */
const measured = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const shell = document.querySelector('.automata-shell') as HTMLElement
    const safe = (shell.querySelector('.action-hints:not(.measure)') as HTMLElement).getBoundingClientRect()
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, so it is written in here
    const shown = (part: Element): boolean => {
      const style = getComputedStyle(part)
      const box = part.getBoundingClientRect()
      return style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.left > -999
    }
    const named = (selector: string, kind: string) =>
      [...shell.querySelectorAll(selector)]
        .filter(shown)
        .map((part, index) => ({ kind: `${kind} ${index + 1}`, part, box: part.getBoundingClientRect() }))
    const buttons = [...named('.action-hints .bar button', 'bar button'), ...named('.action-hints .hop', 'Hold chip')]
    const others = [
      ...named('.hud .chip', 'HUD chip'),
      ...named('.touch .pad', 'touch control'),
      ...named('.action-hints .marker', 'marker'),
    ]
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, so it is written in here
    const meet = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    const inside = (box: DOMRect): boolean =>
      box.left >= safe.left - 0.5 &&
      box.top >= safe.top - 0.5 &&
      box.right <= safe.right + 0.5 &&
      box.bottom <= safe.bottom + 0.5
    const found: string[] = []
    for (const [at, one] of buttons.entries()) {
      if (!inside(one.box)) found.push(`${one.kind} is not whole inside the box`)
      if (one.part.scrollWidth > one.part.clientWidth + 1) found.push(`${one.kind}'s word is cut`)
      for (const pad of others.filter(({ part }) => part.matches('.pad'))) {
        const shadow = getComputedStyle(pad.part).boxShadow
        const edge = parseFloat(shadow.match(/[\d.]+px/g)!.at(-1)!)
        const outline = parseFloat(getComputedStyle(one.part).outlineWidth)
        const gap =
          Math.max(
            pad.box.left - one.box.right,
            one.box.left - pad.box.right,
            pad.box.top - one.box.bottom,
            one.box.top - pad.box.bottom,
          ) -
          edge -
          outline
        if (!Number.isFinite(gap) || gap < 8) found.push(`${one.kind} is ${gap}px from ${pad.kind}`)
      }
      for (const other of [...others, ...buttons.slice(at + 1)])
        if (meet(one.box, other.box)) found.push(`${one.kind} meets ${other.kind}`)
    }
    // The count of pictures (criterion 12): whole inside the box and clear of every other chip and control.
    const chips = others.filter((other) => !other.kind.startsWith('marker'))
    for (const count of named('.hud .chip.count', 'count')) {
      if (!inside(count.box)) found.push(`${count.kind} is not whole inside the box`)
      for (const other of chips)
        if (other.part !== count.part && meet(count.box, other.box)) found.push(`${count.kind} meets ${other.kind}`)
    }
    return found
  })

/** How many separate dark marks cross the middle row of a picture of a light button (in the page, by a canvas). */
const marks = (page: Page, picture: Buffer): Promise<number> =>
  page.evaluate(async (data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
    const pen = canvas.getContext('2d') as CanvasRenderingContext2D
    pen.drawImage(image, 0, 0)
    const row = pen.getImageData(0, Math.floor(image.height / 2), image.width, 1).data
    let count = 0
    let inMark = false
    for (let x = image.width * 0.2; x < image.width * 0.8; x++) {
      const at = Math.floor(x) * 4
      const dark = (row[at] ?? 255) + (row[at + 1] ?? 255) + (row[at + 2] ?? 255) < 3 * 170
      if (dark && !inMark) count += 1
      inMark = dark
    }
    return count
  }, picture.toString('base64'))

const sizes = ['own', 'sideways'] as const
for (const size of sizes)
  for (const actions of [3, 7])
    for (const language of ['en', 'es'])
      for (const textSize of [0, 2])
        for (const readableFont of [false, true])
          test(`10a criteria 10 and 12 measured: ${actions} actions, ${size} box, ${language}, text ${textSize}${readableFont ? ', letters on' : ''}`, async ({
            page,
            served,
          }, info) => {
            test.skip(
              size === 'sideways' && info.project.name !== 'small-phone',
              'the 212 px box: a small phone on its side',
            )
            const copy = await withUse(served.built)
            const where = textSize === 2 ? 'top-right' : 'top-left'
            changeFile(copy.dir, 'screens/hud.json', (file) => ({
              ...file,
              items: [
                ...(file['items'] as unknown[]),
                { type: 'count', icon: 'heart', shows: 'game.score', of: 3, label: 'stars', where },
              ],
            }))
            try {
              if (size === 'sideways') await page.setViewportSize({ width: 640, height: 360 })
              await page.addInitScript(
                (kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)),
                { language, languagePicked: true, textSize, readableFont },
              )
              await play(page, copy.url, `?things=${actions}&near=2`)
              await walk(page, 200, 178, 60)
              await expect(bar(page).locator('.act.lit')).toBeVisible()
              await expect(markers(page)).toHaveCount(2)
              await frames(page, 4)
              const name = `${info.project.name}-${size}-${actions}-${language}-text${textSize}${readableFont ? '-letters' : ''}`
              const picture = await page.screenshot()
              await info.attach(name, { body: picture, contentType: 'image/png' })
              if (process.env['B7_SHOTS']) writeFileSync(`${process.env['B7_SHOTS']}/${name}.png`, picture)
              expect(await measured(page)).toEqual([])
              // "..." is three dots whatever the letters: three dark marks along its middle, drawn, not a font's glyph.
              const more = bar(page).locator('.more')
              if (await more.isVisible()) expect(await marks(page, await more.screenshot())).toBe(3)
            } finally {
              await copy.close()
            }
          })

/** Check the three rectangles in the game picture, independently of their markers. */
const holdsOnThings = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const { canvas, scale, view } = window['__automata'].view()
    const things = [172, 200, 228].map((x) => {
      const left = canvas.left + (x - 10 - view.left) * scale
      const top = canvas.top + (170 - view.top) * scale
      return { left, top, right: left + 20 * scale, bottom: top + 16 * scale }
    })
    const chips = [...document.querySelectorAll('.action-hints .hop')].map((chip) => chip.getBoundingClientRect())
    return chips.filter((chip) =>
      things.some(
        (at) => Math.max(chip.left - at.right, at.left - chip.right, chip.top - at.bottom, at.top - chip.bottom) < 8,
      ),
    ).length
  })

for (const [width, height] of [
  [1280, 720],
  [640, 360],
] as const)
  test(`10a criterion 10b measured: three things in reach by keys, ${width} by ${height}, es, text 2, letters on: every Hold chip is clear, each thing lit in turn`, async ({
    page,
    served,
  }, info) => {
    test.skip(info.project.name !== 'computer', 'Hold chips show by keys or a pad')
    const copy = await withUse(served.built)
    try {
      await page.setViewportSize({ width, height })
      await keepSettings(page, { language: 'es', languagePicked: true, textSize: 2, readableFont: true })
      await play(page, copy.url, '?things=3&near=3')
      await walk(page, 200, 178, 60)
      await expect(markers(page)).toHaveCount(3)
      // Tab walks the lit action across all three things; every step is measured.
      // oxlint-disable no-await-in-loop -- one step after another, each measured before the next Tab
      for (let step = 0; step < 7; step++) {
        await frames(page, 4)
        const shown = await page.locator('.automata-shell .action-hints .hop').count()
        if (width === 1280) expect(shown).toBe(2)
        expect(await measured(page)).toEqual([])
        expect(await holdsOnThings(page)).toBe(0)
        await page.keyboard.press('Tab')
        await ticks(page, 2)
      }
      // oxlint-enable no-await-in-loop
    } finally {
      await copy.close()
    }
  })

test('10a review I2: when the game fails in a tick, the error screen keeps Tab and Enter, even when the game binds them', async ({
  page,
  served,
}) => {
  const copy = await withUse(served.built)
  // A game action on Enter too, so both keys the error screen needs are bound in play.
  changeFile(copy.dir, 'config/controls.json', (file) => ({
    ...file,
    actions: [
      ...(file['actions'] as unknown[]),
      { id: 'shout', label: 'shout', kind: 'button', keys: ['Enter'], pad: [] },
    ],
  }))
  try {
    await play(page, copy.url, '?throw')
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible({ timeout: 15_000 })
    const focused = (): Promise<string> => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')
    // Tab walks the page's stops in order (the screen itself first): it reaches "Try again", then "Main menu".
    const tabTo = async (name: string): Promise<void> => {
      // oxlint-disable-next-line no-await-in-loop -- one Tab at a time, each read before the next
      for (let press = 0; press < 4 && (await focused()) !== name; press++) await page.keyboard.press('Tab')
      expect(await focused()).toBe(name)
    }
    await tabTo('Try again')
    await tabTo('Main menu')
    await page.keyboard.press('Enter')
    await screenIs(page, 'menu')
  } finally {
    await copy.close()
  }
})

for (const [width, height] of [
  [360, 640],
  [640, 183],
  [640, 212],
] as const)
  for (const language of ['en', 'es'])
    for (const textSize of [0, 2])
      test(`10a HUD and Hold clearance at ${width} by ${height}, ${language}, text ${textSize}`, async ({
        page,
        served,
      }, info) => {
        const copy = await withUse(served.built)
        try {
          changeFile(copy.dir, 'screens/hud.json', (file) => ({
            ...file,
            items: [
              { type: 'count', icon: 'heart', of: 3, shows: 'game.score', label: 'stars', where: 'top-left' },
              { type: 'bar', shows: 'game.score', label: 'dash', where: 'top-left' },
              { type: 'text', as: 'time', shows: 'game.ticksLeft', label: 'time', where: 'top' },
            ],
          }))
          await page.setViewportSize({ width, height })
          await keepSettings(page, { language, languagePicked: true, textSize })
          await play(page, copy.url, '?helpersBoard')
          await walk(page, 276, 254, 85)
          await expect(markers(page)).toHaveCount(2)
          await frames(page, 5)
          const picture = await page.screenshot()
          await info.attach('HUD and hints', { body: picture, contentType: 'image/png' })
          if (process.env['B7_SHOTS'])
            writeFileSync(
              `${process.env['B7_SHOTS']}/${info.project.name}-${width}-${height}-${language}-${textSize}.png`,
              picture,
            )
          if (info.project.name !== 'computer') expect(await measured(page)).toEqual([])
          await checkBoard(page, width, height, info.project.name !== 'computer', language, textSize)
        } finally {
          await copy.close()
        }
      })

for (const height of [183, 212])
  test(`10a-pp: a pop-up waits for the chest, sign and action buttons in a 640 by ${height} box`, async ({
    page,
    served,
  }, info) => {
    const copy = await withUse(served.built)
    try {
      await page.setViewportSize({ width: 640, height })
      await keepSettings(page, { languagePicked: true, flashSeen: true, gpuNoted: true })
      await play(page, copy.url, '?helpersBoard&feedback')
      // Start the five seconds in play. A slow first paint can use them up on the menu.
      await page.evaluate(() => {
        const game = window as unknown as { ownEvents: { emit(name: 'popup', message: { word: string }): void } }
        game.ownEvents.emit('popup', {
          word: 'This device has no graphics card the game can use, so it may run slowly.',
        })
      })
      const popup = page.locator('.automata-shell .popup')
      await expect(popup).toHaveCount(1)
      await expect(popup).toBeVisible()
      await walk(page, 276, 254, 85)
      await expect(markers(page)).toHaveCount(2)
      await expect(bar(page).locator('.act.lit')).toBeVisible()
      if (info.project.name === 'computer') {
        await expect(bar(page).locator('.next')).toBeVisible()
        await expect(page.locator('.action-hints .hop')).toBeVisible()
      } else await expect(page.locator('.hint-touch .marker-hit')).toHaveCount(2)
      const hints = page.locator('.action-hints:not(.measure)')
      expect(await hints.boundingBox()).toMatchObject({ width: 640, height })
      await info.attach('In reach', { body: await page.screenshot(), contentType: 'image/png' })
      expect(await popup.isVisible()).toBe(false)
      await expect(hints).toHaveCSS('--popups', '0px')
      // Stay in reach beyond the message's five seconds. It gets its time back once the hints go.
      await ticks(page, 320)
      await expect(popup).toHaveCount(1)
      if (height === 183) await walk(page, 40, 60, 90)
      else await send(page, 'pause')
      await expect(hints).toHaveCount(0)
      await expect(popup).toBeVisible()
      await info.attach('Clear', { body: await page.screenshot(), contentType: 'image/png' })
      await expect(popup).toHaveCount(0, { timeout: 7000 })
    } finally {
      await copy.close()
    }
  })

const clearView = (page: Page) => page.evaluate(() => window['__automata'].view().uncovered)

for (const language of ['en', 'es'])
  for (const textSize of [0, 2])
    test(`G9–G14: fixed touch slots and clear view, ${language}, text ${textSize}`, async ({ page, served }, info) => {
      test.skip(info.project.name === 'computer', 'Touch slots')
      const copy = await withUse(served.built)
      try {
        await keepSettings(page, { language, languagePicked: true, textSize })
        await play(page, copy.url, '?things=5')
        const probe = page.locator('.act-measure')
        await expect(probe).toHaveCSS('visibility', 'hidden')
        await expect(probe).toHaveAttribute('tabindex', '-1')
        await expect(probe).toHaveAttribute('aria-hidden', 'true')
        const viewports = [
          [1280, 720],
          [360, 640],
          [640, 212],
          [640, 183],
        ] as const
        // oxlint-disable no-await-in-loop -- turn the same game before and after walking into reach
        const before = []
        for (const [width, height] of viewports) {
          await page.setViewportSize({ width, height })
          await frames(page, 6)
          before.push(await clearView(page))
        }
        await walk(page, 200, 178, 60)
        for (const [index, [width, height]] of viewports.entries()) {
          await page.setViewportSize({ width, height })
          await frames(page, 6)
          expect(await clearView(page)).toEqual(before[index])
          const visible = bar(page).locator('.act:visible')
          await expect(visible).toHaveCount(height === 183 ? 1 : 2)
          const result = await page.evaluate(() => {
            const root = document
            const rect = (selector: string) => root.querySelector(selector)!.getBoundingClientRect()
            const { origin, scale, uncovered } = window['__automata'].view()
            const box = rect('[data-automata=box]')
            const x = box.left + origin[0],
              y = box.top + origin[1]
            const buttons = Array.from(document.querySelectorAll('.bar button:not([aria-hidden=true])'), (element) => {
              const { width: across, height: high, left, right, top, bottom } = element.getBoundingClientRect()
              return {
                width: across,
                height: high,
                left,
                top,
                gap: Math.max(
                  left - x - uncovered.right * scale,
                  x + uncovered.left * scale - right,
                  top - y - uncovered.bottom * scale,
                  y + uncovered.top * scale - bottom,
                ),
              }
            })
            return {
              buttons,
              measure: rect('.act-measure').height,
              pauseGap: rect('.pad.main').top - rect('[data-action=pause]').bottom,
            }
          })
          expect(result.pauseGap).toBeGreaterThanOrEqual(8)
          expect(result.measure).toBeGreaterThanOrEqual(48)
          if (width >= 900 || textSize === 2) expect(result.measure).toBeGreaterThan(48)
          else expect(result.measure).toBe(48)
          for (const pill of result.buttons) {
            expect(pill.width).toBeGreaterThanOrEqual(88)
            expect(pill.width).toBeLessThanOrEqual(120)
            expect(pill.height).toBeCloseTo(result.measure, 1)
            expect(pill.gap).toBeGreaterThanOrEqual(0)
          }
          const axis = width > height ? 'left' : 'top'
          expect(result.buttons[0]![axis]).toBeGreaterThan(result.buttons.at(-1)![axis])
          const picture = await page.screenshot({ scale: 'css' })
          const name = `row-${info.project.name}-${width}-${height}-${language}-${textSize}`
          await info.attach(name, { body: picture, contentType: 'image/png' })
          if (process.env['B7_SHOTS']) writeFileSync(`${process.env['B7_SHOTS']}/${name}.png`, picture)
          if (index === 0) {
            for (const first of [2, 4, 0]) {
              await bar(page).locator('.more').tap()
              await expect(bar(page).locator('.act').nth(first)).toHaveClass(/lit/)
              await expect(visible).toHaveCount(first === 4 ? 1 : 2)
              await settled(page)
            }
          }
        }
        // oxlint-enable no-await-in-loop
        await page.keyboard.press('ArrowLeft')
        await expect(probe).toHaveCount(0)
        await expect(bar(page).locator('.next')).toBeVisible()
      } finally {
        await copy.close()
      }
    })

test('G10, G14: one, two and five actions share their slots and leave the same room', async ({
  page,
  served,
}, info) => {
  test.skip(info.project.name === 'computer', 'Touch slots')
  const copy = await withUse(served.built)
  try {
    await page.setViewportSize({ width: 1280, height: 720 })
    const positions = []
    // oxlint-disable no-await-in-loop -- compare three versions of the same chest
    for (const count of [1, 2, 5]) {
      await play(page, copy.url, `?things=${count}`)
      const before = await clearView(page)
      await walk(page, 200, 178, 60)
      await expect(bar(page).locator('.act:visible')).toHaveCount(Math.min(2, count))
      await expect(bar(page).locator('.more:visible')).toHaveCount(count > 2 ? 1 : 0)
      expect(await clearView(page)).toEqual(before)
      positions.push(
        await bar(page)
          .locator('.act:visible')
          .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON())),
      )
    }
    // oxlint-enable no-await-in-loop
    expect(positions[0]).toEqual(positions[2]!.slice(0, 1))
    expect(positions[1]).toEqual(positions[2])
  } finally {
    await copy.close()
  }
})
