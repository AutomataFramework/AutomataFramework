import type { Page } from '@playwright/test'
import { keep } from '../lib/notice-page.ts'
import { reach, tick } from '../lib/game-pieces.ts'
import { uiGame } from '../fixtures/ui-v2/game.ts'
import { audit } from '../lib/audit/audit.ts'
import { compareThemes, layoutBoxes } from '../lib/audit/layout-boxes.ts'
import { insets, prepareScene, scenes, setInsets, viewports, type Frame } from '../lib/audit/scenes.ts'
import { changeFile, expect, frames, open, padPress, padStandIn, screenIs, test } from '../lib/fixture.ts'

test.use({ deviceScaleFactor: 2 })

function configureArc(built: string, extras = 0) {
  changeFile(built, 'pack.json', (file) => ({ ...file, wheel: { items: 'items', play: 'slow' } }))
  changeFile(built, 'config/controls.json', (file) => ({
    ...file,
    actions: [
      {
        id: 'move',
        kind: 'stick',
        keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
        pad: ['stick:left'],
        label: 'move',
      },
      { id: 'jump', kind: 'button', label: 'jump', keys: ['Space'], pad: ['button:0'] },
      { id: 'wheel', kind: 'button', label: 'quickItems', keys: ['KeyQ'], pad: ['button:4'], touch: false },
      { id: 'use', kind: 'button', label: 'read', keys: ['KeyE'], pad: ['button:2'], touch: false },
      ...Array.from({ length: extras }, (_, index) => ({
        id: 'extra' + index,
        label: 'dash',
        kind: 'button',
        keys: [],
        pad: [],
      })),
      (file['actions'] as unknown[])[0],
    ],
  }))
}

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
    .locator('.touch .pad, [data-part=interact], [data-part=quick]')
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

async function checkArc(page: Page, frame: Frame, stress: boolean) {
  const quick = page.locator('[data-part=quick]')
  const slot = (await quick.boundingBox())!
  const side = frame === 'desk' ? 48 : 44
  expect(slot).toMatchObject({ width: side, height: side })
  expect(await quick.evaluate((node) => getComputedStyle(node).boxShadow)).toContain('inset')
  const count = (await quick.locator('b').boundingBox())!
  expect(count.x + count.width).toBe(slot.x + side - 6)
  expect(count.y + count.height).toBe(slot.y + side - 3)
  expect(count.x).toBeGreaterThanOrEqual(slot.x)
  expect(count.y).toBeGreaterThanOrEqual(slot.y)
  const arc = page.locator('[data-part=arc]')
  if (frame === 'desk') {
    await expect(arc).toHaveCount(0)
    await expect(page.locator('[data-part=prompt]')).toContainText(stress ? 'Leer' : 'Read')
    return
  }
  const short = frame !== 'se-p'
  const size = short ? 76 : 96
  expect(await page.locator('[data-part=stick]').boundingBox()).toMatchObject({ width: size, height: size })
  const knob = (await page.locator('[data-part=knob]').boundingBox())!
  expect(knob.width).toBeCloseTo(size * 0.42, 1)
  expect(knob.height).toBeCloseTo(size * 0.42, 1)
  const jump = (await arc.locator('[data-part=jump]').boundingBox())!
  const pill = arc.locator('[data-part=interact]')
  const body = (await pill.boundingBox())!
  expect(body.x + body.width + 14).toBe(jump.x)
  expect(body.y + body.height).toBe(jump.y + 56 - (short ? 0 : 14))
  expect(slot.x + 22).toBe(jump.x + 28)
  expect(slot.y + 44 + 14).toBe(jump.y)
  await expect(pill.locator('strong')).toHaveText(stress ? 'Leer' : 'Read')
  await expect(pill.locator('span > span')).toHaveText(stress ? 'Letrero' : 'Sign')
}

async function measure(page: Page, frame: Frame, stress: boolean) {
  const phone = frame === 'se-p' || frame === 'se-l'
  if (phone) {
    const canvas = page.locator('canvas')
    await canvas.dispatchEvent('pointerdown', { pointerType: 'touch' })
    await canvas.dispatchEvent('pointerup', { pointerType: 'touch' })
    await expect(page.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'touch')
  }
  if (frame === 'desk') await page.keyboard.press('Shift')
  await frames(page, 4)
  await page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('.touch .pad')].flatMap((pad) =>
        pad.getAnimations().map((animation) => animation.finished),
      ),
    ),
  )
  // The countdown fill is a measured box, so compare themes at the same drawn tick.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
  // A 100 ms frame advances at most six ticks. Draw the final steps individually for the exact countdown.
  for (let remaining = 120 - (await tick(page)); remaining > 6; remaining -= 6) {
    // oxlint-disable-next-line no-await-in-loop -- the same clock advances one frame at a time
    await page.clock.fastForward(100)
  }
  await reach(page, 120)
  expect(await tick(page)).toBe(120)
  await feedback(page, frame, stress)
  await checkArc(page, frame, stress)
  const { findings: issues } = await audit(page, frame)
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
        configureArc(game.built)
        await page.clock.install()
        await prepareScene(page, { frame, view: 'hud', context: 'sign', stress })
        async function snapshot(style: string) {
          changeFile(game.built, 'theme.json', (file) => ({ ...file, style }))
          await open(page, game.hudUrl + '&sign&pickup&action=sign' + (frame === 'desk' ? '' : '&touch'))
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

test('the touch arc follows the available action and never draws a placeholder', async ({ page }) => {
  const game = await uiGame()
  try {
    configureArc(game.built)
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.hudUrl + '&touch')
    const arc = page.locator('[data-part=arc]')
    await expect(arc.locator('button')).toHaveCount(2)
    const interact = arc.locator('[data-part=interact]')
    await expect(interact).toHaveCount(0)
    const change = async (action: string) =>
      page.evaluate((value) => {
        document.documentElement.dataset['action'] = value
      }, action)
    await change('talk')
    await expect(interact).toHaveAccessibleName('Talk Smith')
    await change('forge')
    await expect(interact).toHaveAccessibleName('Open Forge')
    await change('sign')
    await expect(interact).toHaveAccessibleName('Read Sign')
    await expect(arc.locator('button')).toHaveCount(3)
    await interact.click()
    await expect(page.locator('[data-part=caption]')).toBeVisible()
    await change('')
    await expect(interact).toHaveCount(0)
    await expect(arc.locator('button')).toHaveCount(2)
    changeFile(game.built, 'pack.json', (file) => ({ ...file, wheel: undefined }))
    await open(page, game.hudUrl + '&touch')
    await expect(arc.locator('button')).toHaveCount(1)
    await expect(arc.locator('[data-part=jump]')).toBeVisible()
  } finally {
    await game.close()
  }
})

test('keyboard and gamepad show the bound prompt beside a 48px quick slot', async ({ page }) => {
  const game = await uiGame()
  try {
    configureArc(game.built)
    await padStandIn(page)
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'sign' })
    await open(page, game.hudUrl + '&action=sign')
    await screenIs(page, 'play')
    await page.keyboard.press('Shift')
    const prompt = page.locator('[data-part=prompt]')
    const quick = page.locator('[data-part=quick]')
    await expect(prompt.locator('.cap')).toHaveText('E')
    await expect(page.locator('[data-part=arc]')).toHaveCount(0)
    expect(await quick.boundingBox()).toMatchObject({ width: 48, height: 48 })
    await padPress(page, 2)
    await expect(prompt.getByRole('img')).toBeVisible()
    await expect(page.locator('[data-part=caption]')).toBeVisible()
    await expect(page.locator('[data-part=arc]')).toHaveCount(0)
    expect(await quick.boundingBox()).toMatchObject({ width: 48, height: 48 })
  } finally {
    await game.close()
  }
})

test('without a HUD or menu the keyboard and gamepad prompt clears the safe insets', async ({ page }) => {
  const game = await uiGame()
  try {
    configureArc(game.built)
    changeFile(game.built, 'screens/flow.json', (file) => {
      const screens = file['screens'] as Record<string, unknown>
      screens['play'] = { play: true, on: { pause: 'pause', win: 'win', lose: 'lose' } }
      return file
    })
    await padStandIn(page)
    await prepareScene(page, { frame: 'se-l', view: 'hud', context: 'talk' })
    await open(page, game.hudUrl + '&action=talk')
    await screenIs(page, 'play')
    await page.keyboard.press('Shift')
    const prompt = page.locator('[data-part=prompt]')
    const check = async () => {
      await expect(page.locator('.hud, [data-part=caption], [data-part=toast]')).toHaveCount(0)
      const rect = (await prompt.boundingBox())!
      expect(rect.x + rect.width).toBe(667 - 47 - 8)
      expect(rect.y + rect.height).toBe(375 - 21 - 8)
    }
    await expect(prompt.locator('.cap')).toHaveText('E')
    await check()
    await padPress(page, 2)
    await expect(prompt.getByRole('img')).toBeVisible()
    await check()
    await expect(prompt).toHaveAttribute('data-film', 'out')
    // With no wheel, the interaction is the last offer that could remount the held stick.
    changeFile(game.built, 'pack.json', (file) => ({ ...file, wheel: undefined }))
    await open(page, game.hudUrl + '&touch&action=talk')
    const canvas = page.locator('canvas')
    await expect(page.locator('[data-part=interact]')).toBeVisible()
    const stick = page.locator('[data-part=stick]')
    const touch = { pointerType: 'touch', pointerId: 7, clientX: 150, clientY: 250 }
    await canvas.dispatchEvent('pointerdown', touch)
    await expect(stick).toHaveAttribute('data-floating', '')
    await page.evaluate(() => {
      document.documentElement.dataset['action'] = ''
    })
    await expect(page.locator('[data-part=interact]')).toHaveCount(0)
    await expect(stick).toHaveAttribute('data-floating', '')
    await canvas.dispatchEvent('pointerup', touch)
  } finally {
    await game.close()
  }
})

function withoutJump(built: string) {
  configureArc(built, 2)
  changeFile(built, 'config/controls.json', (file) => ({
    ...file,
    actions: (file['actions'] as { id: string }[]).filter((action) => action.id !== 'jump'),
  }))
}

test('without Jump the quick slot and interaction use only their own space', async ({ page }) => {
  const game = await uiGame()
  try {
    withoutJump(game.built)
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.hudUrl + '&touch')
    const arc = page.locator('[data-part=arc]')
    const quick = arc.locator('[data-part=quick]')
    await expect(quick).toBeVisible()
    expect(await quick.boundingBox()).toEqual({ x: 1220, y: 660, width: 44, height: 44 })
    expect(await arc.boundingBox()).toEqual(await quick.boundingBox())
    await page.evaluate(() => {
      document.documentElement.dataset['action'] = 'talk'
    })
    const interact = arc.locator('[data-part=interact]')
    await expect(interact).toBeVisible()
    const pill = (await interact.boundingBox())!
    expect(pill.x + pill.width + 14).toBe(1220)
    expect(pill.y + pill.height).toBe(704)
    expect(await quick.boundingBox()).toEqual({ x: 1220, y: 660, width: 44, height: 44 })
    expect(await arc.boundingBox()).toEqual({ ...pill, width: pill.width + 58 })
  } finally {
    await game.close()
  }
})

test('extra buttons return to their exact homes after an interaction disappears', async ({ page }) => {
  const game = await uiGame()
  try {
    withoutJump(game.built)
    changeFile(game.built, 'pack.json', (file) => ({ ...file, wheel: undefined }))
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.hudUrl + '&touch')
    const arc = page.locator('[data-part=arc]')
    const extras = page.locator('.touch > .pad.button')
    const boxes = () => extras.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()))
    await expect(extras).toHaveCount(2)
    await expect(arc).toHaveCount(0)
    const homes = await boxes()
    await page.evaluate(() => {
      document.documentElement.dataset['action'] = 'talk'
    })
    const interact = arc.locator('[data-part=interact]')
    await expect(interact).toBeVisible()
    await frames(page, 2)
    expect(await boxes()).not.toEqual(homes)
    await page.evaluate(() => {
      document.documentElement.dataset['action'] = ''
    })
    await expect(arc).toHaveCount(0)
    await frames(page, 2)
    expect(await boxes()).toEqual(homes)
    await page.evaluate(() => {
      document.documentElement.dataset['action'] = 'talk'
    })
    await expect(interact).toBeVisible()
    const pill = (await interact.boundingBox())!
    expect(pill.x + pill.width).toBe(1264)
    expect(pill.y + pill.height).toBe(704)
    expect(await arc.boundingBox()).toEqual(pill)
  } finally {
    await game.close()
  }
})

test('a saved Jump keeps its position and size while the arc clears it', async ({ page }) => {
  const game = await uiGame()
  try {
    configureArc(game.built)
    await page.setViewportSize(viewports.desk)
    await keep(page, {
      language: 'en',
      touch: [
        { from: 'left', across: 80, up: 80, size: 1 },
        { from: 'right', across: 64, up: 64, size: 1.25 },
      ],
    })
    await open(page, game.hudUrl + '&touch&action=forge')
    const arc = page.locator('[data-part=arc]')
    await expect(arc.locator('button')).toHaveCount(2)
    await frames(page, 3)
    const jump = { x: 1166, y: 606, width: 100, height: 100 }
    expect(await page.locator('.touch > .pad.button').boundingBox()).toEqual(jump)
    const rect = (await arc.boundingBox())!
    expect(Math.max(jump.x - rect.x - rect.width, jump.y - rect.y - rect.height)).toBeGreaterThanOrEqual(12)
  } finally {
    await game.close()
  }
})

test('a returning RTL stick stays under the thumb on release and a second touch', async ({ page }) => {
  const game = await uiGame()
  try {
    configureArc(game.built)
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.hudUrl + '&touch')
    const stick = page.locator('[data-part=stick]')
    await expect(stick).toBeVisible()
    const positions = await stick.evaluate(async (node) => {
      document.documentElement.dir = 'rtl'
      const centre = () => node.getBoundingClientRect().left + node.clientWidth / 2
      const touch = async (type: string, clientX: number) => {
        window.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: 7, clientX, clientY: 500 }))
        await new Promise(requestAnimationFrame)
        return centre()
      }
      return [
        centre(),
        await touch('pointerdown', 900),
        await touch('pointerup', 900),
        await touch('pointerdown', 920),
        await touch('pointerup', 920),
      ]
    })
    expect(positions).toEqual([1214, 900, 900, 920, 920])
    await expect.poll(async () => (await stick.boundingBox())!.x).toBe(1166)
  } finally {
    await game.close()
  }
})

async function compareLiveThemes(page: Page, label: string) {
  const shell = page.locator('.automata-shell')
  const snapshot = async (style: string) => {
    await shell.evaluate((node, value) => {
      node.dataset['theme'] = value
    }, style)
    return layoutBoxes(page)
  }
  const base = await snapshot('base')
  const modern = await snapshot('modern')
  const retro = await snapshot('retro')
  expect(compareThemes({ base, modern, retro }), label).toEqual({
    baseModern: 0,
    baseRetro: 0,
    modernRetro: 0,
  })
  await snapshot('base')
}

test('extra buttons clear the touch arc in both directions and at every box size', async ({ page }) => {
  const game = await uiGame()
  try {
    configureArc(game.built, 5)
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'forge', stress: true })
    await open(page, game.hudUrl + '&touch&action=forge')
    const arc = page.locator('[data-part=arc]')
    await expect(arc.locator('button')).toHaveCount(3)
    await expect(page.locator('.touch > .pad.button')).toHaveCount(5)
    // oxlint-disable no-await-in-loop -- resize the same live controls and mirror the safe box
    for (const dir of ['ltr', 'rtl']) {
      await page.evaluate((value) => {
        document.documentElement.dir = value
      }, dir)
      for (const frame of ['se-p', 'se-l', 'box', 'desk'] as const) {
        await page.setViewportSize(viewports[frame])
        await setInsets(page, frame)
        await frames(page, 4)
        await compareLiveThemes(page, frame + ' ' + dir)
        const failures = await arc.evaluate((node) => {
          const root = node.closest('.touch')!
          const area = root.getBoundingClientRect()
          const box = node.getBoundingClientRect()
          const stick = root.querySelector('[data-part=stick]')!.getBoundingClientRect()
          const maps = [...document.querySelectorAll('[data-part=minimap]')]
            .map((map) => map.getBoundingClientRect())
            .filter((map) => map.width > 0 && map.height > 0)
          const extras = [...root.querySelectorAll(':scope > .pad.button')].map((button) =>
            button.getBoundingClientRect(),
          )
          return extras
            .filter(
              (extra, index) =>
                extra.width < 44 ||
                extra.height < 44 ||
                extra.left < area.left ||
                extra.right > area.right ||
                extra.top < area.top ||
                extra.bottom > area.bottom ||
                [box, stick, ...maps, ...extras.slice(index + 1)].some(
                  (other) =>
                    Math.max(
                      extra.left - other.right,
                      other.left - extra.right,
                      extra.top - other.bottom,
                      other.top - extra.bottom,
                    ) < 12,
                ),
            )
            .map((extra) => extra.toJSON())
        })
        expect(failures, frame + ' ' + dir).toEqual([])
        const quick = (await arc.locator('[data-part=quick]').boundingBox())!
        const jump = (await arc.locator('[data-part=jump]').boundingBox())!
        expect(quick.y + quick.height + 14).toBe(jump.y)
        const edge = (await page.locator('.touch').boundingBox())!
        const pad = frame === 'desk' ? 16 : 8
        expect(dir === 'rtl' ? jump.x - edge.x : edge.x + edge.width - jump.x - jump.width).toBe(pad)
      }
    }
    // oxlint-enable no-await-in-loop
  } finally {
    await game.close()
  }
})

test('themes leave every element and text run fixed across the forty scenes', async ({ browser }) => {
  test.setTimeout(240000)
  const plain = await uiGame()
  const phone = await uiGame(true)
  try {
    for (const game of [plain, phone]) configureArc(game.built)
    // oxlint-disable no-await-in-loop -- the scenes share two builds and the last scene changes the inventory
    for (const scene of scenes) {
      const game = scene.frame === 'desk' || scene.frame === 'box' ? plain : phone
      if (scene.view === 'inventory' && scene.slots) {
        changeFile(game.built, 'items.json', (file) => {
          const items = file['items'] as Record<string, unknown>[]
          while (items.length < 24) items.push({ ...items[0], id: 'loaf' + items.length })
          return file
        })
      }
      const page = await browser.newPage({ deviceScaleFactor: 2 })
      try {
        await prepareScene(page, scene)
        const hud = scene.view === 'hud'
        const url = hud ? game.hudUrl + '&action=' + scene.context : game.hudUrl + '&wayfind'
        await open(page, url + (scene.frame === 'desk' ? '' : '&touch'))
        await screenIs(page, 'play')
        if (hud) {
          await expect(page.locator('[data-part=interact],[data-part=prompt]')).toBeVisible()
        } else {
          await page.keyboard.press('i')
          const tab = page.getByRole('tab').nth(['inventory', 'map', 'journal', 'skills', 'shop'].indexOf(scene.view))
          await tab.click()
          await expect(tab).toHaveAttribute('aria-selected', 'true')
          if (scene.slots) {
            const grid = page.getByRole('listbox', { name: 'Inventory' })
            await expect(grid.getByRole('option')).toHaveCount(scene.slots)
          }
          await expect(page.locator('[data-part=arc], [data-part=prompt], [data-part=quick]')).toHaveCount(0)
        }
        await frames(page, 4)
        await compareLiveThemes(page, JSON.stringify(scene))
      } finally {
        await page.close()
      }
    }
    // oxlint-enable no-await-in-loop
  } finally {
    await Promise.all([plain.close(), phone.close()])
  }
})
