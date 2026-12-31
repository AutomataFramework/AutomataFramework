import type { Page } from '@playwright/test'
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

async function measure(page: Page, frame: Frame, stress: boolean) {
  const phone = frame === 'se-p' || frame === 'se-l'
  if (phone) {
    const canvas = page.locator('canvas')
    await canvas.dispatchEvent('pointerdown', { pointerType: 'touch' })
    await canvas.dispatchEvent('pointerup', { pointerType: 'touch' })
    await expect(page.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'touch')
  }
  await frames(page, 4)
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
        await prepareScene(page, { frame, view: 'hud', context: 'talk', stress })
        async function snapshot(style: string) {
          changeFile(game.built, 'theme.json', (file) => ({ ...file, style }))
          await open(page, game.hudUrl)
          await screenIs(page, 'play')
          await expect(page.locator('.automata-shell')).toHaveAttribute('data-theme', style)
          const boxes = await measure(page, frame, stress)
          await page.screenshot({ path: info.outputPath(frame + '-' + style + '.png'), scale: 'css' })
          return boxes
        }
        const base = await snapshot('base')
        const modern = await snapshot('modern')
        const retro = await snapshot('retro')
        expect(compareThemes({ base, modern, retro })).toEqual({ baseModern: 0, baseRetro: 0, modernRetro: 0 })
        await page.locator('[data-action=map]:visible, [data-part=minimap] button:visible').click()
        await expect(page.locator('.game-screen .drawing')).toBeVisible()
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
