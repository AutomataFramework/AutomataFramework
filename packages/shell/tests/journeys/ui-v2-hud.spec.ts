import type { Page } from '@playwright/test'
import { reach, tick } from '../lib/game-pieces.ts'
import { uiGame } from '../fixtures/ui-v2/game.ts'
import { audit } from '../lib/audit/audit.ts'
import { compareThemes, layoutBoxes } from '../lib/audit/layout-boxes.ts'
import { insets, prepareScene, type Frame } from '../lib/audit/scenes.ts'
import { changeFile, expect, frames, open, screenIs, test } from '../lib/fixture.ts'

test.use({ deviceScaleFactor: 2 })

async function capsule(page: Page, roomy: boolean) {
  const bar = page.locator('[data-part=system-bar]')
  const buttons = bar.locator('[data-part=hud-button]:visible')
  const actions = await buttons.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-action')))
  expect(actions).toEqual(roomy ? ['menu', 'pause'] : ['map', 'menu', 'pause'])
  const separators = await bar
    .locator('i:visible')
    .evaluateAll((lines) => lines.map((line) => [line.clientWidth, line.clientHeight]))
  expect(separators).toEqual(
    roomy
      ? [[1, 18]]
      : [
          [1, 18],
          [1, 18],
        ],
  )
  const bounds = (await bar.boundingBox())!
  expect(bounds).toMatchObject({ width: roomy ? 89 : 134, height: 44 })
  const cells = await Promise.all((await buttons.all()).map((button) => button.boundingBox()))
  for (const [index, cell] of cells.entries()) {
    expect(cell).toEqual({ x: bounds.x + 45 * index, y: bounds.y, width: 44, height: 44 })
  }
  const map = page.locator('[data-part=minimap]')
  if (roomy) {
    expect(await map.boundingBox()).toEqual({ x: bounds.x - 176, y: bounds.y, width: 168, height: 108 })
    await expect(map.locator('button')).toBeVisible()
  } else {
    await expect(map).toBeHidden()
    await expect(page.locator('.hud .drawing')).toBeHidden()
  }
}

async function feedback(page: Page, frame: Frame, stress: boolean) {
  const toast = page.locator('[data-part=toast]')
  const caption = page.getByRole('button', { name: stress ? /Cerrar.*El puente/ : /Close.*The bridge/ })
  await expect(toast).toBeVisible()
  await expect(caption).toBeVisible()
  const bar = (await page.locator('[data-part=system-bar]').boundingBox())!
  const pickup = (await toast.boundingBox())!
  const strip = (await caption.boundingBox())!
  expect(pickup.height).toBeCloseTo(stress ? 26.8 : 22, 1)
  const text = toast.locator('.name')
  await expect(text).toHaveText(stress ? 'Estrella atrapada' : 'Star caught')
  await expect(text).toHaveCSS('white-space', 'nowrap')
  expect(await text.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(stress && frame === 'se-p')
  if (frame === 'se-p') {
    expect((await page.locator('.lane').boundingBox())!).toMatchObject({ x: bar.x, y: bar.y + 50, width: 134 })
    expect(pickup.x + pickup.width).toBe(bar.x + bar.width)
    await expect(text).toHaveCSS('text-overflow', 'ellipsis')
    expect(strip.x * 2 + strip.width).toBe(375)
  } else if (frame === 'box') {
    expect(pickup.x + pickup.width).toBe(bar.x - 12)
    expect(pickup.y).toBeLessThan(bar.y + bar.height)
    if (!stress) expect(pickup.y).toBe(bar.y + 10)
  } else {
    expect(pickup.y).toBe(bar.y)
    expect(pickup.x + pickup.width / 2).toBeCloseTo(page.viewportSize()!.width / 2, 1)
  }
  await expect(caption).toHaveCSS('max-width', frame === 'desk' ? '480px' : '360px')
  expect(strip.width).toBeGreaterThanOrEqual(44)
  expect(strip.height).toBeGreaterThanOrEqual(44)
  const lines = await caption.locator('.caption-text').evaluate((node) => {
    const line = parseFloat(getComputedStyle(node).lineHeight)
    return Math.round(node.scrollHeight / line)
  })
  expect(lines).toBeLessThanOrEqual(2)
  if (!stress) expect(lines).toBe(frame === 'desk' ? 1 : 2)
  expect(strip.height).toBeLessThanOrEqual(stress ? 63 : 52)
  if (!stress) {
    await expect(caption.locator('svg:last-of-type')).toBeVisible()
    await expect(caption.locator('svg:first-child')).toHaveCSS('visibility', frame === 'box' ? 'hidden' : 'visible')
    expect(strip.height).toBe(frame === 'desk' ? 44 : 52)
    if (frame !== 'desk') expect(Math.abs(strip.width - (frame === 'box' ? 230 : 231))).toBeLessThanOrEqual(1)
  }
  const player = await page.evaluate(() => {
    const { origin, scale } = window['__automata'].view()
    const box = document.querySelector('[data-automata=box]')!.getBoundingClientRect()
    // The fixture spawns a 16px player at (40, 170).
    return { x: box.left + origin[0] + 48 * scale, y: box.top + origin[1] + 178 * scale }
  })
  for (const part of [pickup, strip])
    expect(
      part.x + part.width <= player.x - 22 ||
        part.x >= player.x + 22 ||
        part.y + part.height <= player.y - 22 ||
        part.y >= player.y + 22,
    ).toBe(true)
  const line = (await caption.locator('i').boundingBox())!
  expect(line).toMatchObject({ x: strip.x + 18, y: strip.y + strip.height - 6, height: 3 })
  const pads = await page
    .locator('.touch .pad')
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON() as DOMRect))
  if (frame !== 'desk') {
    expect(pads.length).toBeGreaterThanOrEqual(3)
    expect(await page.locator('.touch .stick').count()).toBe(1)
    for (const pad of pads) {
      expect(pickup.y + pickup.height).toBeLessThan(pad.top)
      if (frame === 'se-p') expect(strip.y + strip.height).toBeLessThan(pad.top)
      else expect(pad.right <= strip.x || pad.left >= strip.x + strip.width || pad.bottom <= strip.y).toBe(true)
    }
    if (frame !== 'se-p') {
      expect(strip.x).toBeGreaterThan(pads[0]!.right)
      expect(strip.x + strip.width).toBeLessThan(pads[1]!.left)
    }
  }
}

async function measure(page: Page, frame: Frame, stress: boolean) {
  const phone = frame === 'se-p' || frame === 'se-l'
  if (phone) {
    const canvas = page.locator('canvas')
    await canvas.dispatchEvent('pointerdown', { pointerType: 'touch' })
    await canvas.dispatchEvent('pointerup', { pointerType: 'touch' })
    await expect(page.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'touch')
  }
  await frames(page, 4)
  await page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('.touch .pad')].flatMap((pad) =>
        pad.getAnimations().map((animation) => animation.finished),
      ),
    ),
  )
  // The countdown fill is a measured box, so compare themes at the same drawn tick.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100))
  await reach(page, 60)
  expect(await tick(page)).toBe(60)
  await feedback(page, frame, stress)
  const { findings } = await audit(page, frame)
  // The touch arc belongs to the next controls change.
  const issues = findings.filter(({ check }) => check !== 'arc')
  if (stress && frame === 'se-l') {
    // At 1.3× the approved two rows end at 66.8px, past the centre's 57.8px top edge.
    const objective = (await page.locator('[data-part=objective]').boundingBox())!
    const covered = issues.find(({ check }) => check === 'playfield')
    const intersection = (objective.x + objective.width - 667 * 0.2) * (objective.y + objective.height - 52 - 289 * 0.2)
    expect(Number(covered?.detail ?? 0)).toBeCloseTo(intersection, 2)
    expect(objective.y + objective.height - 52).toBeCloseTo(66.8, 1)
    expect(issues.filter(({ check }) => check !== 'playfield')).toEqual([])
  } else expect(issues).toEqual([])
  const pad = frame === 'desk' ? 16 : 8
  const top = (phone ? 52 + insets[frame].top : 0) + (frame === 'se-l' || frame === 'box' ? 6 : pad)
  const row = page.locator('[data-part=stats]')
  await expect(row.locator('[data-part=stat]')).toHaveCount(3)
  expect(await row.boundingBox()).toMatchObject({ x: insets[frame].left + pad, y: top })
  expect((await row.boundingBox())!.height).toBeCloseTo(stress ? 31.4 : 26, 1)
  const goal = page.locator('[data-part=objective]')
  await expect(goal).toContainText(stress ? 'Encuentra' : 'Find')
  await expect(goal.locator('b')).toHaveCSS('border-top-width', '0px')
  if (!stress) expect((await goal.boundingBox())!.height).toBe(22)
  const bar = (await page.locator('[data-part=system-bar]').boundingBox())!
  expect(bar.y).toBe(top)
  expect(bar.x + bar.width).toBe(page.viewportSize()!.width - insets[frame].right - pad)
  await capsule(page, frame === 'desk')
  return layoutBoxes(page)
}

for (const frame of ['se-p', 'se-l', 'box', 'desk'] as const)
  for (const stress of [false, true]) {
    test(`HUD zones on ${frame} at ${stress ? 'Spanish text size 2' : 'default size'}`, async ({ page }, info) => {
      const game = await uiGame(frame === 'se-p' || frame === 'se-l')
      try {
        const errors: string[] = []
        page.on('pageerror', (error) => errors.push(error.message))
        changeFile(game.built, 'config/controls.json', (file) => ({
          ...file,
          actions: [
            {
              id: 'move',
              kind: 'stick',
              keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
              pad: ['stick:left'],
              label: 'move',
            },
            ...(file['actions'] as unknown[]),
          ],
        }))
        await page.clock.install()
        await prepareScene(page, { frame, view: 'hud', context: 'sign', stress })
        async function snapshot(style: string) {
          changeFile(game.built, 'theme.json', (file) => ({ ...file, style }))
          await open(page, game.hudUrl + '&sign&pickup' + (frame === 'desk' ? '' : '&touch'))
          await screenIs(page, 'play')
          await expect(page.locator('.automata-shell')).toHaveAttribute('data-theme', style)
          const boxes = await measure(page, frame, stress)
          const shadow = await page.locator('[data-part=caption]').evaluate((caption) => {
            const probe = document.createElement('span')
            caption.append(probe)
            probe.style.boxShadow = 'var(--caption-frame)'
            const expected = getComputedStyle(probe).boxShadow
            probe.style.boxShadow = '0 0 #0000'
            const clear = getComputedStyle(probe).boxShadow
            probe.remove()
            return { actual: getComputedStyle(caption).boxShadow, expected, clear }
          })
          expect(shadow.actual).toBe(shadow.expected)
          expect(shadow.actual).not.toBe('none')
          expect(shadow.actual === shadow.clear).toBe(style === 'base' && !stress)
          await page.screenshot({ path: info.outputPath(frame + '-' + style + '.png'), scale: 'css' })
          await page.clock.resume()
          return boxes
        }
        const base = await snapshot('base')
        const modern = await snapshot('modern')
        const retro = await snapshot('retro')
        expect(compareThemes({ base, modern, retro })).toEqual({ baseModern: 0, baseRetro: 0, modernRetro: 0 })
        await page.locator('[data-action=map]:visible, [data-part=minimap] button:visible').click()
        await expect(page.locator('.game-screen .drawing')).toBeVisible()
        expect(errors).toEqual([])
      } finally {
        await game.close()
      }
    })
  }

test('only a roomy game box shows the full map', async ({ page }) => {
  const game = await uiGame()
  try {
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.hudUrl)
    // oxlint-disable no-await-in-loop -- resize the same game across both edges
    for (const [width, height, roomy] of [
      [700, 421, true],
      [699, 421, false],
      [700, 420, false],
      [700, 421, true],
    ] as const) {
      await page.setViewportSize({ width, height })
      await frames(page, 2)
      await capsule(page, roomy)
    }
    // oxlint-enable no-await-in-loop
  } finally {
    await game.close()
  }
})

test('RTL keeps stats on the right and the map and system controls on the left', async ({ page }) => {
  const game = await uiGame()
  try {
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.hudUrl)
    await screenIs(page, 'play')
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl'
    })
    const stats = (await page.locator('[data-part=stats]').boundingBox())!
    const map = (await page.locator('[data-part=minimap]').boundingBox())!
    const bar = (await page.locator('[data-part=system-bar]').boundingBox())!
    const width = page.viewportSize()!.width
    expect(stats.x + stats.width).toBe(width - 16)
    expect(bar.x).toBe(16)
    expect(map.x).toBe(bar.x + bar.width + 8)
    expect(map.x + map.width).toBeLessThan(width / 2)
    expect(stats.x).toBeGreaterThan(width / 2)
  } finally {
    await game.close()
  }
})

test('the pickup and sign mirror in RTL and the entire countdown strip dismisses', async ({ page }) => {
  const game = await uiGame(true)
  try {
    await prepareScene(page, { frame: 'se-p', view: 'hud', context: 'sign', stress: true })
    await open(page, game.hudUrl + '&sign&pickup&touch')
    const caption = page.locator('[data-part=caption]')
    const toast = page.locator('[data-part=toast]')
    await expect(caption).toBeVisible()
    const progress = () => caption.locator('i > b').evaluate((fill) => fill.getBoundingClientRect().width)
    const initial = await progress()
    expect(initial).toBeGreaterThan(0)
    await expect.poll(progress).toBeLessThan(initial)
    const before = (await toast.boundingBox())!
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl'
    })
    await frames(page, 2)
    expect((await toast.boundingBox())!).toEqual({ ...before, x: 375 - before.x - before.width })
    await expect(toast).toHaveCSS('padding-right', '8px')
    await expect(toast).toHaveCSS('padding-left', '12px')
    const strip = (await caption.boundingBox())!
    const timer = (await caption.locator('i').boundingBox())!
    expect(timer.x + timer.width).toBe(strip.x + strip.width - 18)
    const fill = (await caption.locator('i > b').boundingBox())!
    expect(fill.x + fill.width).toBeCloseTo(timer.x + timer.width, 1)
    const position = { x: 3, y: strip.height / 2 }
    if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await caption.tap({ position })
    else await caption.click({ position })
    await expect(caption).toHaveCount(0)
    await expect(toast).toBeVisible()
    await open(page, game.hudUrl + '&sign')
    await caption.focus()
    await page.keyboard.press('Enter')
    await expect(caption).toHaveCount(0)
    await screenIs(page, 'play')
  } finally {
    await game.close()
  }
})

test('switching to keys after dismissing a sign clears the touch offsets', async ({ page }) => {
  const game = await uiGame()
  try {
    await prepareScene(page, { frame: 'se-p', view: 'hud', context: 'sign' })
    await open(page, game.hudUrl + '&sign')
    const caption = page.locator('[data-part=caption]')
    const offsets = () =>
      page
        .locator('.caption-lane')
        .evaluate((lane) =>
          ['--controls', '--stick-edge', '--arc-edge'].map((name) => lane.style.getPropertyValue(name)),
        )
    await expect(caption).toBeVisible()
    await page.locator('canvas').dispatchEvent('pointerdown', { pointerType: 'touch' })
    await page.locator('canvas').dispatchEvent('pointerup', { pointerType: 'touch' })
    await expect(page.locator('.touch')).toBeVisible()
    expect((await offsets()).every((value) => value.endsWith('px'))).toBe(true)
    await caption.click()
    await expect(caption).toHaveCount(0)
    await page.keyboard.press('Shift')
    await expect(page.locator('.touch')).toHaveCount(0)
    expect(await offsets()).toEqual(['', '', ''])
  } finally {
    await game.close()
  }
})
