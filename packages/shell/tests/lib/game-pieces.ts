import type { Page } from '@playwright/test'
import { changeFile, open, ownCopy } from './fixture.ts'
import { setRoundSeconds } from './test-game.ts'

export const send = (page: Page, event: string) => page.evaluate((name) => window['__automata'].send(name), event)
export const tick = (page: Page) => page.evaluate(() => window['__automata'].state().tick)

/** Keep the ordinary test game's screenshots unchanged. Only the copy opts into the new flow and lists. */
export async function pieces(built: string, seconds = 12, count = true) {
  const copy = await ownCopy(built)
  setRoundSeconds(copy.dir, seconds)
  changeFile(copy.dir, 'screens/flow.json', (file) => {
    const screens = file['screens'] as Record<string, Record<string, unknown>>
    if (count) screens['play']!['resumeCount'] = true
    screens['credits']!['on'] = { done: 'menu' }
    return file
  })
  changeFile(copy.dir, 'screens/lose.json', (file) => ({
    ...file,
    items: [{ type: 'text', words: 'deaths', shows: { count: 'game.life.deaths' } }, ...(file['items'] as unknown[])],
  }))
  changeFile(copy.dir, 'screens/credits-screen.json', (file) => ({
    ...file,
    back: false,
    items: [{ type: 'list', from: 'credits', scrolls: true }],
  }))
  changeFile(copy.dir, 'config/controls.json', (file) => ({
    ...file,
    actions: [
      ...(file['actions'] as unknown[]),
      { id: 'use', kind: 'button', label: 'open', keys: ['KeyE'], pad: ['button:2'] },
    ],
  }))
  return copy
}

export async function begin(page: Page, url: string, settings: Record<string, unknown> = {}, opening = false) {
  await page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), {
    languagePicked: true,
    ...settings,
  })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await open(page, url, opening ? '?pieces&touch&opening' : '?pieces&touch')
  await page.clock.pauseAt(new Date('2026-01-01T00:05:00Z'))
  await send(page, 'skip')
  await send(page, 'new-game')
  await page.clock.runFor(80)
}

/** Advance at most one simulation tick per frame, including at half speed. */
export async function reach(page: Page, target: number, speed = 100) {
  const from = await tick(page)
  await page.clock.runFor(Math.max(0, Math.floor(((target - from - 1) * 100000) / (60 * speed))))
  for (let step = 0; step < 5; step++) {
    // oxlint-disable-next-line no-await-in-loop -- stop on this exact tick
    if ((await tick(page)) >= target) break
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.runFor(16)
  }
}
