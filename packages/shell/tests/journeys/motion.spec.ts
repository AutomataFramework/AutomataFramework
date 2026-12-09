// C13 of the full integration spec: every move of a shell part runs through anime.js, scaled by Less motion, and none
// is a CSS transition or keyframe. At Normal the card rises (or grows) and fades in, at Less it only fades in, in 0.4
// of the time, and at None nothing moves; a switch's knob slides at Normal and jumps at None.
import type { Page } from '@playwright/test'
import { expect, open, openSection, screenIs, test } from '../lib/fixture.ts'

type Seen = { css: number; moves: { target: string; properties: string[]; duration: number }[] }

/** Every animation running on the shell now: how many are CSS ones, and what each of the others moves. */
const running = (page: Page): Promise<Seen> =>
  page.evaluate(() => {
    const all = document.getAnimations().filter((a) => a.playState === 'running')
    return {
      css: all.filter((a) => a instanceof CSSAnimation || a instanceof CSSTransition).length,
      moves: all
        .filter((a) => !(a instanceof CSSAnimation || a instanceof CSSTransition))
        .map((a) => {
          const effect = a.effect as KeyframeEffect
          const target = effect.target as Element | null
          const properties = [
            ...new Set(
              effect
                .getKeyframes()
                .flatMap((k) =>
                  Object.keys(k).filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)),
                ),
            ),
          ].toSorted()
          return {
            target: target?.className.toString() ?? '',
            properties,
            duration: Number(effect.getTiming().duration),
          }
        }),
    }
  })

async function atMotion(page: Page, game: string, motion: number): Promise<void> {
  await page.addInitScript((level) => {
    localStorage.setItem('automata:test-game:settings', JSON.stringify({ motion: level }))
  }, motion)
  await open(page, game)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
}

/** What moves on a part, all its anime.js moves together (anime.js runs one Web Animation per property). */
const on = (seen: Seen, part: string) => {
  const found = seen.moves.filter((move) => move.target.split(' ').includes(part))
  if (found.length === 0) return undefined
  return {
    properties: found.flatMap((move) => move.properties).toSorted(),
    duration: Math.max(...found.map((move) => move.duration)),
  }
}
const card = (seen: Seen) => on(seen, 'screen')
const scrim = (seen: Seen) => on(seen, 'scrim')

test('Less motion 0: the card moves in through anime.js, with transform and opacity, and no CSS moves anything', async ({
  page,
  game,
}) => {
  await atMotion(page, game, 0)
  await page.evaluate(() => window['__automata'].send('settings'))
  const seen = await running(page)
  expect(seen.css).toBe(0)
  expect(card(seen)?.properties).toEqual(['opacity', 'transform'])
  // A phone's stage is under 600 px wide, so the card rises as a sheet in 460 ms.
  expect(card(seen)?.duration).toBe(460)
})

test('Less motion 0: the dim behind a pause card fades in through anime.js', async ({ page, game }) => {
  await atMotion(page, game, 0)
  await page.evaluate(() => window['__automata'].send('new-game'))
  await screenIs(page, 'play')
  await page.evaluate(() => window['__automata'].send('pause'))
  const seen = await running(page)
  expect(seen.css).toBe(0)
  expect(scrim(seen)?.properties).toEqual(['opacity'])
  expect(scrim(seen)?.duration).toBe(240)
})

test('Less motion 1: the card only fades in, in 0.4 of the time', async ({ page, game }) => {
  await atMotion(page, game, 1)
  await page.evaluate(() => window['__automata'].send('settings'))
  const seen = await running(page)
  expect(seen.css).toBe(0)
  expect(card(seen)?.properties).toEqual(['opacity'])
  expect(card(seen)?.duration).toBeCloseTo(184, 0)
})

test('Less motion 2: nothing moves, and the switch knob jumps', async ({ page, game }) => {
  await atMotion(page, game, 2)
  await page.evaluate(() => window['__automata'].send('settings'))
  expect(await running(page)).toEqual({ css: 0, moves: [] })
  await page.evaluate(() => window['__automata'].send('accessibility'))
  await openSection(page, 'Hearing and speech')
  await page.locator('.automata-shell button.switch').first().dispatchEvent('click')
  expect(await running(page)).toEqual({ css: 0, moves: [] })
})

test('Less motion 0: a switch knob slides over, through anime.js', async ({ page, game }) => {
  await atMotion(page, game, 0)
  await page.evaluate(() => window['__automata'].send('settings'))
  await page.evaluate(() => window['__automata'].send('accessibility'))
  await openSection(page, 'Hearing and speech')
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  await page.locator('.automata-shell button.switch:not(.preset)').first().dispatchEvent('click')
  const seen = await running(page)
  expect(seen.css).toBe(0)
  expect(on(seen, 'knob')?.properties).toEqual(['transform'])
})

test('Less motion 0: a button gives a little under a finger, through anime.js', async ({ page, game }) => {
  await atMotion(page, game, 0)
  await page.locator('.automata-shell button.item.primary').dispatchEvent('pointerdown')
  const seen = await running(page)
  expect(seen.css).toBe(0)
  expect(on(seen, 'item')?.properties).toEqual(['transform'])
  expect(on(seen, 'item')?.duration).toBe(140)
})

test('Less motion 0: a move leaves no style behind, so a knob turned on and off again sits back on the left', async ({
  page,
  game,
}) => {
  await atMotion(page, game, 0)
  await page.evaluate(() => window['__automata'].send('settings'))
  await page.evaluate(() => window['__automata'].send('accessibility'))
  await openSection(page, 'Hearing and speech')
  const switched = page.locator('.automata-shell button.switch:not(.preset)').first()
  const settled = () => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  await settled()
  expect(await page.locator('.automata-shell .screen').getAttribute('style')).toBeNull()
  await switched.dispatchEvent('click')
  await settled()
  expect(await switched.locator('.knob').getAttribute('style')).toBeNull()
  await switched.dispatchEvent('click')
  await settled()
  expect(await switched.locator('.knob').evaluate((knob) => getComputedStyle(knob).transform)).toBe('none')
})
