// The look, judged by what the browser computes rather than by pixels: card width and place, text sizes, fonts, the
// colour of each part, button size, one main button, the corner's points, the focus ring, no blur and only moves that
// are cheap to draw. Shots of each screen at four sizes go to `test-results/look/` for a person to look at.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { choose, expect, open, screenIs, test } from '../lib/fixture.ts'

const themes = fileURLToPath(new URL('../fixtures/themes/', import.meta.url))
const sizes = [
  { name: '375x667', width: 375, height: 667, base: 17 },
  { name: '667x375', width: 667, height: 375, base: 17 },
  { name: '1024x768', width: 1024, height: 768, base: 21 },
  { name: '1280x720', width: 1280, height: 720, base: 22 },
]

/** Serves the game with a theme file listed in automata.json, as a game's own files would. */
async function withTheme(page: Page, name: 'dark' | 'pixel'): Promise<void> {
  await page.route('**/automata.json', async (route) => {
    const response = await route.fetch()
    const manifest = (await response.json()) as { content: object[] }
    manifest.content.push({ id: 'theme', kind: 'theme', path: 'content/theme.json' })
    await route.fulfill({ response, json: manifest })
  })
  await page.route('**/content/theme.json', (route) =>
    route.fulfill({ contentType: 'application/json', body: readFileSync(join(themes, `${name}.json`), 'utf8') }),
  )
}

const toRgb = (text: string): [number, number, number] =>
  (text.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) as [number, number, number]
const hexRgb = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function luminance([r, g, b]: [number, number, number]): number {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}
const ratio = (a: [number, number, number], b: [number, number, number]): number => {
  const [hi, lo] = [luminance(a), luminance(b)].toSorted((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}
/** The number of points in an SVG path made of `M x y L x y ... Z`. */
const points = (d: string): number => (d.match(/[ML]/g) ?? []).length

/** What the screen on show computes to: one call, so every figure is from the same moment. */
// oxlint-disable consistent-function-scoping -- these helpers run inside the page, so they must be written inside it
const measure = (page: Page) =>
  page.evaluate(() => {
    const q = <Found extends Element>(s: string): Found | null => document.querySelector<Found>(s)
    const css = (e: Element | null, p: string): string => (e ? getComputedStyle(e).getPropertyValue(p) : '')
    const rect = (e: Element | null) => e?.getBoundingClientRect()
    const layer = q('.layer')
    const card = q('.screen')
    const stage = q('.automata-shell')
    const buttons = [...document.querySelectorAll<HTMLElement>('button.item')]
    const transitions = [...document.querySelectorAll('.automata-shell, .automata-shell *')].flatMap((e) => {
      const s = getComputedStyle(e)
      const times = s.transitionDuration.split(',').map((t) => Number.parseFloat(t))
      return s.transitionProperty
        .split(',')
        .map((p, i) => ({ p: p.trim(), t: times[i % times.length] ?? 0 }))
        .filter((x) => x.t > 0)
        .map((x) => x.p)
    })
    return {
      base: Number.parseFloat(css(layer, 'font-size')),
      stage: { width: rect(stage)?.width ?? 0, height: rect(stage)?.height ?? 0 },
      card: { rect: rect(card)?.toJSON() as DOMRect, animation: css(card, 'animation-timing-function') },
      titleFont: css(q('h1'), 'font-family'),
      titleWeight: css(q('h1'), 'font-weight'),
      labelFont: css(q('.item .lbl'), 'font-family'),
      labelWeight: css(q('.item .lbl'), 'font-weight'),
      cardFill: css(q('.screen > .shape .body'), 'fill'),
      cardStroke: css(q('.screen > .shape .body'), 'stroke'),
      cardStrokeWidth: css(q('.screen > .shape .body'), 'stroke-width'),
      cardPath: q('.screen > .shape .body')?.getAttribute('d') ?? '',
      buttonPath: q('button.item > .shape .body')?.getAttribute('d') ?? '',
      buttonFill: css(q('button.item:not(.primary) > .shape .body'), 'fill'),
      buttonWords: css(q('button.item:not(.primary)'), 'color'),
      primaryFill: css(q('.item.primary > .shape .body'), 'fill'),
      primaryWords: css(q('.item.primary'), 'color'),
      words: css(card, 'color'),
      muted: css(q('.back'), 'color'),
      buttons: buttons.map((b) => ({
        height: b.getBoundingClientRect().height,
        em: Number.parseFloat(css(b, 'font-size')),
      })),
      primaries: document.querySelectorAll('.item.primary').length,
      blur: [...document.querySelectorAll('.automata-shell *')].filter((e) => {
        const v = getComputedStyle(e).getPropertyValue('backdrop-filter')
        return v !== '' && v !== 'none'
      }).length,
      transitions: [...new Set(transitions)],
      fontsLoaded: {
        title: document.fonts.check("700 20px 'Bricolage Grotesque Variable'"),
        main: document.fonts.check("600 20px 'Figtree Variable'"),
      },
    }
  })

async function toMenu(page: Page): Promise<void> {
  await screenIs(page, 'splash')
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  // The card animates in: wait until it has settled before measuring.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
}

for (const size of sizes) {
  test(`the default look at ${size.name}: card, type, parts, corners and focus`, async ({ page, game }, info) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await open(page, game)
    await page.evaluate(() => document.fonts.ready)
    await toMenu(page)
    const m = await measure(page)

    // Layout: under 600 px the card is a bottom sheet across the stage, from 600 px a centred card of at most 25em.
    expect(m.base).toBe(size.base)
    const card = m.card.rect
    if (size.width < 600) {
      expect(card.width).toBeCloseTo(size.width, 0)
      expect(card.bottom).toBeCloseTo(size.height, 0)
      expect(card.height).toBeLessThanOrEqual(size.height * 0.94 + 1)
      expect(points(m.cardPath)).toBe(2 * 19 + 2)
    } else {
      expect(card.width).toBeCloseTo(Math.min(size.width - 2 * size.base, 25 * size.base), 0)
      expect(card.left + card.width / 2).toBeCloseTo(size.width / 2, 0)
      expect(card.height).toBeLessThanOrEqual(size.height - 1.4 * size.base + 1)
      expect(points(m.cardPath)).toBe(4 * 19)
    }
    expect(points(m.buttonPath)).toBe(4 * 19)

    // Type: Bricolage Grotesque 700 for titles, Figtree 600 for buttons.
    expect(m.titleFont).toContain('Bricolage Grotesque Variable')
    expect(m.titleWeight).toBe('700')
    expect(m.labelFont).toContain('Figtree Variable')
    expect(m.labelWeight).toBe('600')
    expect(m.fontsLoaded).toEqual({ title: true, main: true })

    // Colour: each part takes its own token, and no part holds a colour of its own.
    expect(toRgb(m.cardFill)).toEqual(hexRgb('#f4f6f8'))
    expect(toRgb(m.words)).toEqual(hexRgb('#131a22'))
    expect(toRgb(m.buttonFill)).toEqual(hexRgb('#e2e7ec'))
    expect(toRgb(m.buttonWords)).toEqual(hexRgb('#131a22'))
    expect(toRgb(m.primaryFill)).toEqual(hexRgb('#131a22'))
    expect(toRgb(m.primaryWords)).toEqual(hexRgb('#ffffff'))

    // Buttons are big (3.5em, and never under 44 px) and the screen has exactly one main button.
    expect(m.buttons.length).toBeGreaterThan(0)
    for (const b of m.buttons) {
      expect(b.height).toBeGreaterThanOrEqual(3.5 * b.em - 1)
      expect(b.height).toBeGreaterThanOrEqual(44)
    }
    expect(m.primaries).toBe(1)

    // Nothing blurs, and only transform and opacity move.
    expect(m.blur).toBe(0)
    expect(m.transitions.filter((p) => !['transform', 'opacity'].includes(p))).toEqual([])
    expect(m.card.animation).toContain('cubic-bezier')

    // The focus ring: keys show it round the button, 3 to 1 against the card.
    await page.keyboard.press('ArrowDown')
    const ring = await page.evaluate(() => {
      const e = document.querySelector('button.item:focus-visible > .shape .ring')
      return e ? { stroke: getComputedStyle(e).stroke, width: getComputedStyle(e).strokeWidth } : null
    })
    expect(ring).not.toBeNull()
    expect(ratio(toRgb(ring?.stroke ?? ''), toRgb(m.cardFill))).toBeGreaterThanOrEqual(3)

    // The shots: each screen at this size.
    const shoot = async (name: string): Promise<void> => {
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
      await page.screenshot({ path: info.outputPath(`${size.name}-${name}.png`) })
    }
    await shoot('menu')
    for (const [event, name] of [
      ['settings', 'settings'],
      ['language', 'language'],
    ] as const) {
      // oxlint-disable-next-line no-await-in-loop -- one screen after another
      await page.evaluate((e) => window['__automata'].send(e), event)
      // oxlint-disable-next-line no-await-in-loop
      await shoot(name)
    }
    await page.evaluate(() => window['__automata'].send('back'))
    await page.evaluate(() => window['__automata'].send('sound'))
    await shoot('sound')
    await page.evaluate(() => window['__automata'].send('back'))
    await page.evaluate(() => window['__automata'].send('accessibility'))
    await shoot('accessibility')
    await page.evaluate(() => window['__automata'].send('back'))
    await page.evaluate(() => window['__automata'].send('controls'))
    await shoot('controls')
  })
}

for (const name of ['dark', 'pixel'] as const) {
  test(`a theme file restyles the shell from tokens alone: ${name}`, async ({ page, game }, info) => {
    await withTheme(page, name)
    await page.setViewportSize({ width: 1280, height: 720 })
    await open(page, game)
    await toMenu(page)
    const m = await measure(page)
    const theme = JSON.parse(readFileSync(join(themes, `${name}.json`), 'utf8')) as {
      colours: Record<string, string>
      outline?: number
    }
    expect(toRgb(m.cardFill)).toEqual(hexRgb(theme.colours.page ?? ''))
    expect(toRgb(m.words)).toEqual(hexRgb(theme.colours.words ?? ''))
    expect(toRgb(m.buttonFill)).toEqual(hexRgb(theme.colours.button ?? ''))
    expect(toRgb(m.primaryFill)).toEqual(hexRgb(theme.colours.primary ?? ''))
    expect(toRgb(m.primaryWords)).toEqual(hexRgb(theme.colours.primaryWords ?? ''))
    // Words stay readable against the part they sit on.
    expect(ratio(toRgb(m.words), toRgb(m.cardFill))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(toRgb(m.buttonWords), toRgb(m.buttonFill))).toBeGreaterThanOrEqual(4.5)
    expect(ratio(toRgb(m.primaryWords), toRgb(m.primaryFill))).toBeGreaterThanOrEqual(4.5)
    if (name === 'pixel') {
      // Square corners are four points, the card has a 4 px outline in the words colour, and the entry steps.
      expect(points(m.cardPath)).toBe(4)
      expect(points(m.buttonPath)).toBe(4)
      expect(m.cardStrokeWidth).toBe('4px')
      expect(toRgb(m.cardStroke)).toEqual(hexRgb(theme.colours.words ?? ''))
      expect(m.card.animation).toContain('steps(5)')
      expect(m.titleFont).toContain('monospace')
    } else {
      expect(points(m.cardPath)).toBe(4 * 19)
      expect(m.titleFont).toContain('Bricolage Grotesque Variable')
    }
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
    await page.screenshot({ path: info.outputPath(`theme-${name}-menu.png`) })
    // The same theme holds in play, with the hud.
    await choose(page, 'New game')
    await screenIs(page, 'play')
    await page.screenshot({ path: info.outputPath(`theme-${name}-play.png`) })
  })
}

test('the game canvas is drawn at the size it is shown, so it is not blurry on a sharp screen', async ({
  page,
  game,
}) => {
  await open(page, game)
  await page.evaluate(() => document.fonts.ready)
  const m = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const box = canvas?.getBoundingClientRect()
    const level = window['__automata'].graphics().level
    return { backing: canvas?.width ?? 0, shown: box?.width ?? 0, ratio: window.devicePixelRatio, level }
  })
  // Real pixels behind each shown pixel: at least 90% of what the screen can show at this graphics level (Low 1,
  // Medium 1.5, High all of it), and never over the 3x cap.
  const cap = [1, 1, 1.5, Infinity][m.level] ?? Infinity
  const wanted = Math.min(m.shown * Math.min(m.ratio, cap), 3 * 640)
  expect(m.backing).toBeGreaterThanOrEqual(wanted * 0.9)
})

/** Opens the game with these settings already kept, as a returning player would have them. */
async function withSettings(page: Page, settings: Record<string, unknown>): Promise<void> {
  await page.addInitScript((kept) => {
    localStorage.setItem('automata:test-game:settings', JSON.stringify(kept))
  }, settings)
}
const settle = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
const go = async (page: Page, ...events: string[]): Promise<void> => {
  for (const event of events)
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    await page.evaluate((e) => window['__automata'].send(e), event)
  await settle(page)
}

/** What the Accessibility screen (where the three steps are) computes to at one set of levels. */
const levels = (page: Page) =>
  page.evaluate(() => {
    const css = (s: string, p: string): string => {
      const e = document.querySelector(s)
      return e ? getComputedStyle(e).getPropertyValue(p) : ''
    }
    return {
      base: Number.parseFloat(css('.layer', 'font-size')),
      titleFont: css('h1', 'font-family'),
      labelFont: css('.item .lbl', 'font-family'),
      stepsDirection: css('.item.steps', 'flex-direction'),
      card: css('.screen > .shape .body', 'fill'),
      cardStroke: css('.screen > .shape .body', 'stroke'),
      cardStrokeWidth: css('.screen > .shape .body', 'stroke-width'),
      words: css('.screen', 'color'),
      muted: css('.back', 'color'),
      button: css('button.item:not(.primary) > .shape .body', 'fill'),
      buttonWords: css('button.item:not(.primary)', 'color'),
      buttonStrokeWidth: css('button.item:not(.primary) > .shape .body', 'stroke-width'),
      stepWords: css('.step', 'color'),
      stepBody: css('.step > .shape .body', 'fill'),
      line: css('.pips i:not(.on)', 'background-color'),
      scrim: css('.scrim', 'background-color'),
      knob: css('.knob', 'transition-duration'),
      cardAnimation: css('.screen', 'animation-name'),
      cardDuration: css('.screen', 'animation-duration'),
      moving: [...document.querySelectorAll('.automata-shell *')].filter((e) => {
        const s = getComputedStyle(e)
        return (
          (s.animationName !== 'none' && Number.parseFloat(s.animationDuration) > 0) ||
          s.transitionDuration.split(',').some((t) => Number.parseFloat(t) > 0)
        )
      }).length,
    }
  })

for (const textSize of [0, 1, 2] as const) {
  test(`Bigger text ${textSize}: the base size grows by its step, and the rows and font stay as they are`, async ({
    page,
    game,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await withSettings(page, { textSize })
    await open(page, game)
    await go(page, 'skip', 'settings', 'accessibility')
    const m = await levels(page)
    expect(m.base).toBeCloseTo(17 * ([1, 1.15, 1.3][textSize] ?? 0), 1)
    expect(m.titleFont).toContain('Bricolage Grotesque Variable')
    expect(m.stepsDirection).toBe('row')
  })
}

for (const textSize of [1, 2] as const) {
  test(`Bigger text ${textSize} on a small phone: no two chips of the play bar overlap`, async ({ page, game }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await withSettings(page, { textSize })
    await open(page, game)
    await go(page, 'skip', 'new-game')
    const boxes = await page.evaluate(() =>
      [...document.querySelectorAll('.hud .chip')].map((e) => {
        const r = e.getBoundingClientRect()
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
      }),
    )
    expect(boxes.length).toBeGreaterThan(1)
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1))
        expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true)
  })
}

for (const contrast of [0, 1, 2] as const) {
  test(`More contrast ${contrast}: the colours change as the look says, and every words pair is 4.5 to 1`, async ({
    page,
    game,
  }) => {
    await withSettings(page, { contrast })
    await open(page, game)
    await go(page, 'skip', 'settings', 'accessibility')
    const m = await levels(page)
    for (const [words, on] of [
      [m.words, m.card],
      [m.muted, m.card],
      [m.buttonWords, m.button],
      // The − and + of a step button show on its own body.
      [m.stepWords, m.stepBody],
    ] as const)
      expect(ratio(toRgb(words), toRgb(on))).toBeGreaterThanOrEqual(4.5)
    if (contrast === 0) {
      expect(toRgb(m.muted)).toEqual(hexRgb('#4c5866'))
      expect(toRgb(m.line)).toEqual(hexRgb('#c9d1d9'))
      expect(m.scrim).toContain('0.55')
      expect(m.buttonStrokeWidth).not.toBe('2px')
    }
    if (contrast === 1) {
      expect(toRgb(m.muted)).toEqual(toRgb(m.words))
      expect(toRgb(m.line)).toEqual(hexRgb('#6b7682'))
      expect(m.scrim).toContain('0.8')
      expect(m.buttonStrokeWidth).toBe('2px')
    }
    if (contrast === 2) {
      expect(toRgb(m.card)).toEqual([0, 0, 0])
      expect(toRgb(m.words)).toEqual([255, 255, 255])
      expect(toRgb(m.button)).toEqual([255, 255, 255])
      expect(toRgb(m.buttonWords)).toEqual([0, 0, 0])
      expect(toRgb(m.cardStroke)).toEqual([255, 255, 255])
      expect(m.cardStrokeWidth).toBe('2px')
      expect(m.titleFont).toMatch(/^system-ui/)
      // The main button and the focus ring are yellow.
      await go(page, 'back', 'back')
      const main = await page.evaluate(
        () => getComputedStyle(document.querySelector('.item.primary > .shape .body') as Element).fill,
      )
      expect(toRgb(main)).toEqual(hexRgb('#ffea00'))
      await page.keyboard.press('ArrowDown')
      const ring = await page.evaluate(
        () => getComputedStyle(document.querySelector(':focus-visible > .shape .ring') as Element).stroke,
      )
      expect(toRgb(ring)).toEqual(hexRgb('#ffea00'))
    }
  })
}

for (const motion of [0, 1, 2] as const) {
  test(`Less motion ${motion}: moves take ${['their time', '0.4 of it, as fades', 'no time at all'][motion]}`, async ({
    page,
    game,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await withSettings(page, { motion })
    await open(page, game)
    await go(page, 'skip', 'settings', 'accessibility')
    const m = await levels(page)
    if (motion === 0) {
      expect(m.knob).toBe('0.16s')
      expect(m.cardAnimation).toMatch(/sheet$/)
      expect(m.cardDuration).toBe('0.46s')
    }
    if (motion === 1) {
      expect(Number.parseFloat(m.knob)).toBeCloseTo(0.064, 3)
      expect(m.cardAnimation).toMatch(/fade$/)
      expect(Number.parseFloat(m.cardDuration)).toBeCloseTo(0.184, 3)
    }
    if (motion === 2) {
      expect(m.cardAnimation).toBe('none')
      expect(m.moving).toBe(0)
    }
  })
}

test('a fresh profile that asks for less motion starts at level 2, and one that asks for more contrast at level 1', async ({
  page,
  game,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', contrast: 'more' })
  await open(page, game)
  await expect(page.locator('.automata-shell')).toHaveClass(/contrast-1 motion-2/)
  await go(page, 'skip', 'settings')
  expect((await levels(page)).moving).toBe(0)
})

for (const language of ['en', 'es'] as const) {
  test(`the settings and saves screens at the smallest size, at each Bigger text level, in ${language}`, async ({
    page,
    game,
  }, info) => {
    await page.setViewportSize({ width: 375, height: 667 })
    for (const textSize of [0, 1, 2]) {
      // oxlint-disable no-await-in-loop -- one level after another, each shot after the last
      await page.evaluate(() => localStorage.clear()).catch(() => undefined)
      await withSettings(page, { textSize, language })
      await open(page, game)
      await go(page, 'skip', 'new-game')
      await page.waitForTimeout(0)
      await go(page, 'pause', 'main-menu', 'ask-yes', 'continue')
      const shoot = async (name: string): Promise<void> => {
        await settle(page)
        await page.screenshot({ path: info.outputPath(`p5-${language}-text${textSize}-${name}.png`) })
      }
      await shoot('saves')
      await go(page, 'back', 'settings')
      await shoot('settings')
      await go(page, 'language')
      await shoot('language')
      await go(page, 'back', 'sound')
      await shoot('sound')
      await go(page, 'back', 'accessibility')
      await shoot('accessibility')
      await go(page, 'back', 'controls')
      await shoot('controls')
      await go(page, 'move-controls')
      await shoot('move-controls')
      // oxlint-enable no-await-in-loop
    }
  })
}

test('contrast and theme shots of the settings screen, beside the round 2 pictures', async ({ page, game }, info) => {
  await page.setViewportSize({ width: 375, height: 667 })
  for (const contrast of [1, 2]) {
    // oxlint-disable-next-line no-await-in-loop -- one level after another
    await withSettings(page, { contrast })
    // oxlint-disable-next-line no-await-in-loop
    await open(page, game)
    // oxlint-disable-next-line no-await-in-loop
    await go(page, 'skip', 'settings', 'accessibility')
    // oxlint-disable-next-line no-await-in-loop
    await page.screenshot({ path: info.outputPath(`p5-contrast${contrast}-settings.png`) })
  }
  await withSettings(page, { contrast: 0 })
  await open(page, game)
  await go(page, 'skip', 'new-game')
  await page.screenshot({ path: info.outputPath('p5-play-touch.png') })
})
