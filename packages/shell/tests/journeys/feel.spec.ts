import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ratio, toRgb } from '../lib/contrast.ts'
import type { Page } from '@playwright/test'
import type { Feedback } from '@automataframework/core'
import {
  changeFile,
  expect,
  frames,
  framed,
  open,
  openSection,
  ownCopy,
  padPress,
  padStandIn,
  screenIs,
  test,
} from '../lib/fixture.ts'
import { builtWithSix, closeSix, shellWords, six } from '../lib/six-languages.ts'

test.afterAll(closeSix)

async function start(page: Page, url: string, settings: Record<string, unknown>, destination = 'new-game') {
  await page.addInitScript(
    (kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)),
    settings,
  )
  await open(page, url, '?feedback&fallback')
  await page.evaluate((event) => {
    window['__automata'].send('skip')
    window['__automata'].send(event)
  }, destination)
  await screenIs(page, destination === 'new-game' ? 'play' : destination)
  await frames(page)
}

const send = (page: Page, ...items: Feedback[]) =>
  page.evaluate((lines) => {
    const game = window as unknown as { ownEvents: { emit(name: 'feedback', lines: Feedback[]): void } }
    game.ownEvents.emit('feedback', lines)
  }, items)

const freeze = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
const kick = { type: 'kick', strength: 1, direction: [1, 0, 0] } as const
const flash = { type: 'flash', strength: 1 } as const

for (const [shakeStrength, motion, expected] of [
  [100, 0, 10],
  [200, 0, 20],
  [0, 0, 0],
  [100, 1, 5],
  [100, 2, 0],
] as const)
  test(`A23 and A24: ${shakeStrength}% with motion ${motion} moves only the canvas by ${expected} game pixels`, async ({
    page,
    game,
  }) => {
    await page.clock.install()
    await start(page, game, { shakeStrength, motion, contrast: 1 })
    await freeze(page)
    const boxes = () =>
      page
        .locator('.hud .chip, .touch .pad')
        .evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().toJSON()))
    const before = await boxes()
    expect(before.length).toBeGreaterThan(1)
    if (await page.evaluate(() => 'ontouchstart' in window))
      expect(await page.locator('.touch .pad').count()).toBeGreaterThan(0)
    await send(page, kick, flash)
    const moved = await page.evaluate(
      () =>
        (Number.parseFloat(document.querySelector('canvas')?.style.translate ?? '') || 0) /
        window['__automata'].view().scale,
    )
    expect(moved).toBeCloseTo(expected, 3)
    const extra = await page
      .locator('canvas')
      .first()
      .evaluate(
        (canvas) =>
          ((Number(canvas.style.scale || 1) - 1) * canvas.clientWidth) / (2 * window['__automata'].view().scale),
      )
    expect(extra + 0.001).toBeGreaterThanOrEqual(expected)
    expect(await boxes()).toEqual(before)
    const glow = page.locator('.hit-flash')
    if (motion === 2) await expect(glow).toHaveCount(0)
    else {
      await expect(glow).toHaveCSS('opacity', String(1 - motion / 2))
      await expect(page.locator('.hit-edge')).toHaveCSS('border-width', '9px')
      // Test paint order as well as opacity. A negative layer can otherwise hide behind the canvas.
      expect(
        await glow.evaluate((edge) => {
          const picture = document.querySelector('canvas')!.getBoundingClientRect()
          edge.style.pointerEvents = 'auto'
          const top = document.elementFromPoint(picture.left + picture.width / 2, picture.top + picture.height / 2)
          edge.style.pointerEvents = ''
          return top === edge
        }),
      ).toBe(true)
    }
    await page.clock.runFor(600)
    await expect(glow).toHaveCount(0)
    await expect(page.locator('canvas').first()).toHaveCSS('translate', 'none')
    await expect(page.locator('canvas').first()).toHaveCSS('scale', 'none')
  })

test('A25: five hits a second light the edge three times, then death rises and clears on game ticks', async ({
  page,
  game,
}) => {
  await page.clock.install()
  await start(page, game, { contrast: 2 })
  await freeze(page)
  const reading = page.evaluate(async () => {
    const own = (window as unknown as { ownEvents: { emit(name: string, items: Feedback[]): void } }).ownEvents
    const peaks: number[] = []
    for (let hit = 0; hit < 5; hit++) {
      own.emit('feedback', [{ type: 'flash', strength: 0.35 }])
      // oxlint-disable-next-line no-await-in-loop -- read the rendered peak before the next hit
      await Promise.resolve()
      peaks.push(Number(document.querySelector<HTMLElement>('.hit-flash')?.style.opacity))
      // oxlint-disable-next-line no-await-in-loop -- the next hit is 200 ms later
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    return peaks
  })
  await page.clock.runFor(1100)
  const peaks = await reading
  expect(peaks.filter((value) => value === 0.35)).toHaveLength(3)
  const at = await page.evaluate(() => window['__automata'].state().tick)
  await send(page, { type: 'death', at, ticks: 150 })
  await page.clock.runFor(400)
  await expect(page.locator('.hit-dark')).toHaveCSS('opacity', '1')
  await page.clock.runFor(2300)
  await expect(page.locator('.hit-dark')).toHaveCount(0)
})

test('A26: only an active motor shows strength, and Buzz controls scaled dual rumble', async ({ page, game }) => {
  await padStandIn(page)
  await start(page, game, { rumbleStrength: 50 }, 'settings')
  const slider = page.getByRole('slider', { name: 'Rumble strength' })
  await padPress(page, 13)
  await expect(slider).toHaveCount(0)
  await page.evaluate(() => {
    const calls: unknown[] = []
    Object.assign(window, { calls })
    Object.assign(navigator.getGamepads()[0]!, {
      vibrationActuator: { playEffect: async (...args: unknown[]) => calls.push(args) },
    })
  })
  await expect(slider).toHaveValue('50')
  await expect(slider).toHaveAttribute('max', '100')
  await expect(slider).toHaveAttribute('min', '0')
  await expect(slider).toHaveAttribute('step', '10')
  const request = { type: 'rumble', strength: 0.5, milliseconds: 200 } as const
  await send(page, request)
  await page.getByRole('switch', { name: 'Controller rumble', exact: true }).click()
  await expect(slider).toHaveAccessibleDescription('Off while Controller rumble is off')
  await slider.focus()
  await expect(slider).toBeFocused()
  await send(page, request)
  expect(await page.evaluate(() => Reflect.get(window, 'calls'))).toEqual([
    ['dual-rumble', { duration: 200, strongMagnitude: 0.25, weakMagnitude: 0.25 }],
  ])
  await page.evaluate(() => Object.assign(Reflect.get(window, '__pad'), { connected: false }))
  await expect(slider).toHaveCount(0)
  await expect(page.getByRole('switch', { name: /Controller rumble/ })).toHaveCount(0)
})

for (const language of six)
  for (const textSize of [0, 1, 2])
    test(`A24 and A27: Playing notes stay readable and focusable in ${language} at size ${textSize}`, async ({
      page,
    }) => {
      const words = shellWords(language)
      await start(page, (await builtWithSix()).url, { language, textSize, motion: 1, contrast: textSize }, 'settings')
      await page.evaluate(() => window['__automata'].send('accessibility'))
      await openSection(page, words['playing'] ?? '')
      const slider = page.locator('#slider-shake-strength')
      const toggle = page.locator('.switch:has(#note-hit-flash)')
      await expect(slider).toHaveAttribute('max', '200')
      await expect(slider).toHaveAttribute('step', '10')
      await expect(slider).toHaveAccessibleDescription(words['halvedByLessMotion'] ?? '')
      await expect(toggle).toHaveAccessibleDescription(words['halvedByLessMotion'] ?? '')
      await page.locator('.steps button').last().click()
      for (const control of [slider, toggle]) {
        // oxlint-disable-next-line no-await-in-loop -- check both controls in focus order
        await expect(control).toHaveAccessibleDescription(words['offByLessMotion'] ?? '')
        // oxlint-disable-next-line no-await-in-loop
        await control.focus()
        // oxlint-disable-next-line no-await-in-loop
        await expect(control).toBeFocused()
      }
      await expect(slider).toHaveCSS('opacity', '0.4')
      await expect(toggle.locator('.track')).toHaveCSS('opacity', '0.4')
      if (textSize === 2) await expect(toggle.locator('.lbl')).toHaveCSS('color', 'rgb(0, 0, 0)')
      expect(
        await page
          .locator('.row-note')
          .evaluateAll((notes) => notes.every((note) => note.scrollWidth <= note.clientWidth + 1)),
      ).toBe(true)
    })

async function checkClearance(page: Page, expected: number) {
  await frames(page)
  const gaps = await page.locator('.row-note').evaluateAll((notes) =>
    notes.map((note) => {
      const shape = note.closest('.item')!.querySelector('.shape .body')!
      return shape.getBoundingClientRect().bottom - note.getBoundingClientRect().bottom
    }),
  )
  expect(gaps).toHaveLength(expected)
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(8)
}

for (const language of ['en', 'es'])
  for (const textSize of [0, 2])
    test(`A27: tablet outlines clear notes after a short layout in ${language} at size ${textSize}`, async ({
      page,
      game,
    }) => {
      const short = { width: 640, height: 212 }
      const tablet = { width: 810, height: 1080 }
      await page.setViewportSize(short)
      await padStandIn(page)
      await start(page, game, { language, textSize, contrast: 1, motion: 2, buzz: false }, 'settings')
      await page.evaluate(() =>
        Object.assign(navigator.getGamepads()[0]!, { vibrationActuator: { playEffect: async () => {} } }),
      )
      await padPress(page, 13)
      await page.locator('#slider-rumble-strength').focus()
      await page.setViewportSize(tablet)
      await checkClearance(page, 1)
      await page.setViewportSize(short)
      await page.evaluate(() => window['__automata'].send('accessibility'))
      await openSection(page, shellWords(language)['playing']!)
      await page.locator('#slider-shake-strength').focus()
      await page.setViewportSize(tablet)
      await checkClearance(page, 2)
    })

test('A28 and A29: a changed bar expires after two seconds, warns at half and stays at a quarter', async ({
  page,
  served,
}) => {
  const copy = await ownCopy(served.built)
  try {
    changeFile(copy.dir, 'screens/hud.json', (file) => ({
      ...file,
      items: [{ type: 'bar', temporary: true, shows: 'game.health', of: 100, label: 'Health', where: 'top-left' }],
    }))
    await page.clock.install()
    await start(page, copy.url, { motion: 2, contrast: 1 })
    await freeze(page)
    const bar = page.getByRole('meter')
    const health = async (value: number) => {
      await page.evaluate((testHealth) => {
        Object.assign(window, { testHealth })
      }, value)
      await page.clock.runFor(50)
    }
    const pauseAndResume = async () => {
      await page.evaluate(() => window['__automata'].send('pause'))
      await expect(page.locator('.hud')).toHaveCount(0)
      await page.evaluate(() => window['__automata'].send('resume'))
      await expect(page.locator('.hud')).toBeVisible()
    }
    await pauseAndResume()
    await expect(bar).toHaveCount(0)
    await health(80)
    await expect(bar).toHaveClass(/good/)
    await expect(bar.locator('.bar')).toHaveCSS('box-shadow', /inset/)
    await expect(bar.locator('i')).toHaveCSS('background-color', 'rgb(26, 127, 55)')
    await expect(page.locator('.hud [role=status]')).toHaveText('Health: 80%')
    await page.clock.fastForward(1500)
    await health(50)
    await expect(bar).toHaveClass(/warn/)
    await expect(bar.locator('i')).toHaveCSS('background-image', /repeating-linear-gradient/)
    await page.clock.fastForward(1900)
    await expect(bar).toBeVisible()
    await page.clock.runFor(150)
    await expect(bar).toHaveCount(0)
    await health(40)
    await health(25)
    await expect(bar).toHaveClass(/bad/)
    await expect(bar.locator('i')).toHaveCSS('background-color', 'rgb(209, 36, 47)')
    await expect(bar.locator('.body')).toHaveCSS('stroke-width', '2.5px')
    await expect(page.locator('.hud [role=status]')).toHaveText('Health: 25%')
    await pauseAndResume()
    await expect(bar).toHaveClass(/bad/)
    await page.clock.fastForward(2200)
    await expect(bar).toBeVisible()
  } finally {
    await copy.close()
  }
})

test('A28: a bar starting in danger waits for a change in each new round', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  try {
    changeFile(copy.dir, 'screens/hud.json', (file) => ({
      ...file,
      items: [{ type: 'bar', temporary: true, shows: 'game.health', of: 400, label: 'Health', where: 'top-left' }],
    }))
    await start(page, copy.url, { motion: 2 })
    const bar = page.getByRole('meter')
    await expect(bar).toHaveCount(0)
    await page.evaluate(() => {
      Object.assign(window, { testHealth: 50 })
    })
    await expect(bar).toHaveClass(/bad/)
    const track = await bar.locator('.bar').evaluate((part) => ({
      edge: getComputedStyle(part).boxShadow,
      chip: getComputedStyle(part.closest('.chip')!.querySelector('.body')!).fill,
    }))
    expect(track.edge).toContain('inset')
    expect(ratio(toRgb(track.edge), toRgb(track.chip))).toBeGreaterThanOrEqual(3)
    await page.evaluate(() => window['__automata'].send('win'))
    await screenIs(page, 'win')
    await page.evaluate(() => window['__automata'].send('new-game'))
    await screenIs(page, 'play')
    await expect(page.locator('.hud')).toBeVisible()
    await expect(bar).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

for (const [palette, contrast, good, bad] of [
  [0, 0, '#1a7f37', '#d1242f'],
  [1, 1, '#0a6fd6', '#5e0b2b'],
  [2, 2, '#5cc8ff', '#ff2d55'],
  [3, 1, '#1a7f37', '#c2185b'],
] as const)
  test(`A29: palette ${palette} at contrast ${contrast} supplies the bar and hit colours`, async ({ page, game }) => {
    await start(page, game, { palette, contrast })
    const colours = await page.locator('.automata-shell .layer').evaluate((layer) => {
      const style = getComputedStyle(layer)
      return ['--good', '--warn', '--bad'].map((name) => style.getPropertyValue(name).trim())
    })
    expect(colours).toEqual([good, contrast === 2 ? '#ffea00' : '#8c5e00', bad])
  })

for (const motion of [0, 1, 2])
  test('B51 B52 B72 B73 B84: directional hit and still arc at motion ' + motion, async ({ page, game }) => {
    await page.clock.install()
    await start(page, game, { motion, contrast: motion })
    await freeze(page)
    await send(page, { ...flash, from2D: { x: 0, y: 0 } })
    await expect(page.locator('.hit-arc')).toHaveCount(0)
    await send(
      page,
      { ...flash, from2D: { x: -1, y: 0 } },
      { type: 'hit', position2D: { x: 180, y: 140 } },
      { type: 'hit', position2D: { x: 230, y: 140 }, defeat: true },
    )
    const edge = page.locator('.hit-flash')
    if (motion === 2) await expect(edge).toHaveCount(0)
    else {
      await expect(edge).toHaveCSS('opacity', String(1 - motion / 2))
      expect(
        await edge.evaluate(
          (node) => getComputedStyle(node).borderLeftColor !== getComputedStyle(node).borderRightColor,
        ),
      ).toBe(true)
    }
    const arc = page.locator('.hit-arc')
    await expect(arc).toHaveAttribute('opacity', '1')
    const paths = await page.locator('.hit-mark').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('d')))
    expect(new Set(paths).size).toBe(2)
    if (motion !== 1) {
      const bounds = await arc.evaluate(
        (node) => node.closest('svg')!.getBoundingClientRect().toJSON() as { x: number; y: number; height: number },
      )
      const shot = await page.screenshot({ scale: 'css' })
      const colours = await page.evaluate(
        async ({ source, rect }) => {
          const image = new Image()
          image.src = source
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = image.width
          canvas.height = image.height
          const pen = canvas.getContext('2d')!
          pen.drawImage(image, 0, 0)
          const x = Math.round(rect.x),
            y = Math.floor(rect.y + rect.height / 2)
          return Array.from(
            { length: 24 },
            (_, i) => Array.from(pen.getImageData(x + i, y, 1, 1).data.slice(0, 3)) as [number, number, number],
          )
        },
        { source: 'data:image/png;base64,' + shot.toString('base64'), rect: bounds! },
      )
      const rim = colours.find((rgb) => rgb.every((channel) => channel === 255))
      const core = colours.find(([r, g, b]) => r === 209 && g === 36 && b === 47)
      expect(rim, JSON.stringify({ bounds, colours })).toBeDefined()
      expect(core).toBeDefined()
      expect(ratio(rim!, core!)).toBeGreaterThanOrEqual(3)
      expect(ratio(rim!, colours[23]!)).toBeGreaterThanOrEqual(3)
    }
    await page.clock.runFor(320)
    await expect(page.locator('.hit-mark')).toHaveCount(0)
    await page.clock.runFor(280)
    await expect(arc).toHaveAttribute('opacity', '1')
    await page.clock.runFor(300)
    await expect(arc).toHaveCount(0)
  })
test('B53 B74 B75 B81 B82 B83: marked sounds share a ring and keep danger ink', async ({ page, game }) => {
  await page.clock.install()
  await start(page, game, { soundMarks: true })
  await freeze(page)
  const hear = () =>
    page.evaluate(() => {
      const bus = (window as unknown as { ownEvents: { emit(event: string, items: unknown[]): void } }).ownEvents
      bus.emit(
        'heard',
        ['Steps', 'Bell', 'Door', 'Voice', 'Beast'].map((mark, i) => ({
          id: mark,
          mark,
          markKind: 'steps',
          danger: i === 0,
          near: false,
          pan: 0,
          gain: 1 - i / 10,
          seconds: 1,
          position2D: { x: 900, y: 178 },
          facing: 0,
        })),
      )
    })
  await hear()
  await expect(page.locator('.sound-mark')).toHaveCount(1)
  await expect(page.locator('.sound-mark .diamond')).toBeVisible()
  await expect(page.locator('.sound-mark .tooth').first()).toBeVisible()
  await expect(page.locator('.ring .sound-name')).toHaveText('Steps +4')
  await expect(page.locator('.ahead')).toBeVisible()
  await expect(page.locator('.sound-mark')).toHaveCSS('pointer-events', 'none')
  await expect(page.locator('.ring .sound-name')).toHaveCSS('padding', '3px 8px')
  const wings = () =>
    page.locator('.wing').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-length')))
  const before = await wings()
  await page.evaluate(() => {
    Object.assign(window, { showNotice: true })
  })
  await page.clock.runFor(100)
  await expect(page.locator('[data-notice="stars"]')).toBeVisible()
  expect(await wings()).toEqual(before)
  await expect(page.locator('.ring .sound-name')).toHaveText('Steps +4')
  await page.clock.runFor(600)
  await hear()
  await page.clock.runFor(600)
  await expect(page.locator('.sound-mark')).toHaveCount(1)
  await page.clock.runFor(500)
  await expect(page.locator('.sound-mark')).toHaveCount(0)
})

test('B72 B53: both switches suppress their own marks', async ({ page, game }) => {
  await start(page, game, { hitFlash: false })
  await send(page, { ...flash, from2D: { x: 1, y: 0 } }, { type: 'hit', position2D: { x: 120, y: 110 } })
  await page.evaluate(() => {
    const bus = (window as unknown as { ownEvents: { emit(event: string, items: unknown[]): void } }).ownEvents
    bus.emit('heard', [{ mark: 'Bell', gain: 1, seconds: 2, position2D: { x: 900, y: 178 } }])
  })
  await expect(page.locator('.hit-arc,.hit-mark,.hit-flash,.sound-mark')).toHaveCount(0)
})

test('B74: Select hides marks while the edge remains above the frame', async ({ page, served }) => {
  const copy = await framed(served.built, {})
  try {
    await page.addInitScript(() =>
      localStorage.setItem('automata:test-game:settings', JSON.stringify({ soundMarks: true })),
    )
    changeFile(copy.dir, 'automata.json', (file) => ({
      ...file,
      extensions: ['atlas'],
      content: [...(file.content as unknown[]), { id: 'guide', kind: 'select', path: 'guide.json' }],
    }))
    writeFileSync(
      join(copy.dir, 'guide.json'),
      JSON.stringify({
        format: 1,
        id: 'guide',
        kind: 'select',
        tabs: [{ type: 'routes', id: 'river', label: 'stars' }],
      }),
    )
    await open(page, copy.url, '?extension&feedback')
    await page.getByRole('button', { name: 'Open routes' }).click()
    await expect(page.locator('.game-screen')).toBeVisible()
    await send(page, { ...flash, from2D: { x: 1, y: 0 } })
    await page.evaluate(() =>
      (window as unknown as { ownEvents: { emit(name: string, items: unknown[]): void } }).ownEvents.emit('heard', [
        { mark: 'Bell', position2D: { x: 900, y: 178 }, seconds: 3, gain: 1 },
      ]),
    )
    await expect(page.locator('.hit-flash')).toHaveCSS('z-index', '3')
    await expect(page.locator('.ring,.hit-arc')).toHaveCount(0)
  } finally {
    await copy.close()
  }
})
