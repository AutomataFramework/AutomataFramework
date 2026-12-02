// The menus by keys: every part that takes the focus shows its whole focus ring, never cut off by the list or card it
// sits in, and a menu of actions keeps every label in the middle of its button, a row that opens a screen included.
import type { Page } from '@playwright/test'
import { expect, open, pause, screenIs, test } from '../lib/fixture.ts'

const settle = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
const go = async (page: Page, ...events: string[]): Promise<void> => {
  for (const event of events)
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    await page.evaluate((e) => window['__automata'].send(e), event)
  await settle(page)
}

/**
 * Where the focused part's ring is cut: how many pixels of it fall outside each box above it that hides what overflows.
 * The ring is the shape's `.ring` path grown by half its stroke, or the CSS outline where a part has no shape. Empty
 * when the whole ring shows.
 */
const cut = (page: Page) =>
  page.evaluate(() => {
    const focused = document.activeElement as HTMLElement | null
    // Tab also walks out of the game to the page around it: that is not one of the shell's parts.
    if (!focused?.closest('.automata-shell')) return null
    if (!focused.matches(':focus-visible')) return { name: focused.textContent ?? '', cuts: ['focus not shown'] }
    const name = (focused.getAttribute('aria-label') ?? focused.textContent ?? '').replace(/\s+/g, ' ').trim()
    const own = [...focused.children].find((c) => c.matches('svg.shape'))
    const ring = (own ?? focused.closest('.slider')?.querySelector(':scope > svg.shape'))?.querySelector('.ring')
    let box: { left: number; right: number; top: number; bottom: number }
    if (ring && getComputedStyle(ring).stroke !== 'none') {
      const r = ring.getBoundingClientRect()
      const half = Number.parseFloat(getComputedStyle(ring).strokeWidth) / 2
      box = { left: r.left - half, right: r.right + half, top: r.top - half, bottom: r.bottom + half }
    } else {
      const s = getComputedStyle(focused)
      if (s.outlineStyle === 'none') return { name, cuts: ['no ring and no outline'] }
      const grow = Number.parseFloat(s.outlineOffset) + Number.parseFloat(s.outlineWidth)
      const r = focused.getBoundingClientRect()
      box = { left: r.left - grow, right: r.right + grow, top: r.top - grow, bottom: r.bottom + grow }
    }
    const cuts: string[] = []
    for (let e = focused.parentElement; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
      const r = e.getBoundingClientRect()
      const over = Math.max(r.left - box.left, box.right - r.right, r.top - box.top, box.bottom - r.bottom)
      if (over > 0.5) cuts.push(`${e.className || e.tagName}: ${over.toFixed(1)} px`)
    }
    return { name, cuts }
  })

/** Tabs through every part of the screen on show and gathers each one whose ring is cut. */
async function everyRing(page: Page, screen: string): Promise<string[]> {
  const found: string[] = []
  const seen = new Set<string>()
  for (let i = 0; i < 30; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one key at a time, looking after each
    await page.keyboard.press('Tab')
    // oxlint-disable-next-line no-await-in-loop
    await settle(page)
    // oxlint-disable-next-line no-await-in-loop
    const now = await cut(page)
    if (now === null) continue
    if (seen.has(now.name)) break
    seen.add(now.name)
    for (const c of now.cuts) found.push(`${screen} / ${now.name}: ${c}`)
  }
  expect(seen.size).toBeGreaterThan(0)
  return found
}

test('every focus ring shows whole on each menu, by keys', async ({ page, game }) => {
  await open(page, game)
  await go(page, 'skip')
  await screenIs(page, 'menu')
  const cuts = [...(await everyRing(page, 'menu'))]
  await go(page, 'settings')
  cuts.push(...(await everyRing(page, 'settings')))
  for (const screen of ['sound', 'controls', 'accessibility', 'language']) {
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    await go(page, screen)
    // oxlint-disable-next-line no-await-in-loop
    cuts.push(...(await everyRing(page, screen)))
    // oxlint-disable-next-line no-await-in-loop
    await go(page, 'back')
  }
  await go(page, 'back', 'new-game')
  await screenIs(page, 'play')
  await pause(page)
  await screenIs(page, 'pause')
  await settle(page)
  cuts.push(...(await everyRing(page, 'pause')))
  expect(cuts).toEqual([])
})

/** How far each button's label sits from the middle of its button, in pixels, on the screen on show. */
const offCentre = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.screen button.item')].map((b) => {
      const box = b.getBoundingClientRect()
      const label = (b.querySelector('.lbl') ?? b).getBoundingClientRect()
      return {
        name: b.querySelector('.lbl')?.textContent?.trim() ?? '',
        off: Math.round(Math.abs(label.left + label.width / 2 - (box.left + box.width / 2))),
      }
    }),
  )

test('a menu of actions centres every label, the row that opens Settings too', async ({ page, game }) => {
  await open(page, game)
  await go(page, 'skip')
  await screenIs(page, 'menu')
  const menu = await offCentre(page)
  expect(menu.map((b) => b.name)).toContain('Settings')
  expect(menu.filter((b) => b.off > 1)).toEqual([])
  // The ">" that says Settings opens a screen still shows, at the right end of its button.
  const chevron = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.screen button.item.nav')].find((e) => e.textContent?.includes('Settings'))
    const c = b?.querySelector('.chev')?.getBoundingClientRect()
    const r = b?.getBoundingClientRect()
    return c && r ? { shows: c.width > 0, fromRight: r.right - c.right, middle: c.left > r.left + r.width / 2 } : null
  })
  expect(chevron?.shows).toBe(true)
  expect(chevron?.middle).toBe(true)
  await go(page, 'new-game')
  await screenIs(page, 'play')
  await pause(page)
  await screenIs(page, 'pause')
  await settle(page)
  const paused = await offCentre(page)
  expect(paused.map((b) => b.name)).toEqual(['Resume', 'Settings', 'Main menu'])
  expect(paused.filter((b) => b.off > 1)).toEqual([])
})

test('a list of settings keeps its rows lined up on the left, the rows that open a screen too', async ({
  page,
  game,
}) => {
  await open(page, game)
  await go(page, 'skip', 'settings')
  const lefts = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.screen .items > .item')].map((b) =>
      Math.round((b.querySelector('.lbl') ?? b).getBoundingClientRect().left),
    ),
  )
  expect(lefts.length).toBeGreaterThan(3)
  expect(new Set(lefts).size).toBe(1)
})
