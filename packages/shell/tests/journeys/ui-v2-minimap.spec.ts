import type { MapGeometryFile } from '../../../extensions/src/entries/maps.ts'
import type { Locator } from '@playwright/test'
import { uiGame } from '../fixtures/ui-v2/game.ts'
import type { measureMap } from '../fixtures/ui-v2/map-budget.ts'
import { prepareScene, setInsets, viewports } from '../lib/audit/scenes.ts'
import { expect, frames, open, test } from '../lib/fixture.ts'

test.use({ deviceScaleFactor: 2 })

const bounds2D = { x: -32, y: -16, width: 640, height: 360 }
function rectangle(x: number, y: number, width: number, height: number) {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ]
}

const edge = { a2D: { x: 0, y: 0 }, b2D: { x: 200, y: 0 } }
const floor: MapGeometryFile['floors'][number] = {
  id: 'hall',
  from: 0,
  to: 4,
  areas: [
    { id: 'room', kind: 'floor', loops2D: [rectangle(-32, -16, 640, 360), rectangle(10, 10, 10, 10)] },
    ...Array.from({ length: 2044 }, (_, index) => ({
      id: 'block-' + index,
      kind: 'solid' as const,
      loops2D: [rectangle(8 * (index % 64), 40 + 8 * Math.floor(index / 64), 4, 4)],
    })),
  ],
  walls2D: [edge],
  doors2D: [{ ...edge, kind: 'door', b2D: { x: 20, y: 0 } }],
  lines2D: [edge, { a2D: edge.b2D, b2D: { x: 200, y: 100 } }],
}
const geometry: MapGeometryFile = {
  id: 'plan',
  kind: 'mapGeometry',
  format: 1,
  unit: 'pixel',
  bounds2D,
  floors: [floor],
}

async function checkFloor(container: Locator, padding: number) {
  const svg = container.locator(':scope > svg')
  await expect(svg.locator('path')).toHaveCount(5)
  await expect(svg.locator('rect, line, image')).toHaveCount(0)
  const error = await svg.evaluate(
    (element, { bounds, inset }) => {
      const drawing = element as SVGSVGElement
      const box = drawing.getBBox()
      const { clientWidth, clientHeight } = drawing.parentElement!
      const scale = Math.min((clientWidth - 2 * inset) / bounds.width, (clientHeight - 2 * inset) / bounds.height)
      const width = bounds.width * scale
      const height = bounds.height * scale
      return Math.max(
        Math.abs(box.width - width),
        Math.abs(box.height - height),
        Math.abs(box.x - (clientWidth - width) / 2),
        Math.abs(box.y - (clientHeight - height) / 2),
      )
    },
    { bounds: bounds2D, inset: padding },
  )
  expect(error).toBeLessThanOrEqual(0.5)
  await expect(svg.locator('[data-layer="floor"]')).toHaveCSS('fill-rule', 'evenodd')
  await expect(svg.locator('[data-layer="solid"]')).toHaveCSS('fill-rule', 'evenodd')
  return error
}

test('the minimap and Map screen fit the same five paths', async ({ page }) => {
  const game = await uiGame(false, geometry)
  try {
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.url)
    const errors: number[] = []
    // oxlint-disable no-await-in-loop -- both views use the same page and resize it in sequence
    for (const view of ['.hud', '.game-screen']) {
      const drawing = page.locator(view + ' .drawing')
      await expect(drawing).toBeVisible()
      for (const frame of ['se-p', 'se-l', 'zero', 'box', 'desk'] as const) {
        const size = frame === 'zero' ? 'se-l' : frame
        await page.setViewportSize(viewports[size])
        await setInsets(page, size, frame === 'zero')
        await frames(page, 4)
        if (view === '.hud' && size !== 'desk') {
          await expect(drawing).toBeHidden()
          await expect(page.locator('[data-action=map]')).toBeVisible()
          continue
        }
        errors.push(await checkFloor(drawing, view === '.hud' ? 6 : 24))
      }
      if (view === '.hud') await page.locator('.hud button:has(.drawing)').click()
    }
    // oxlint-enable no-await-in-loop
    console.log('5 paths per view, maximum bounds error (px)', Math.max(...errors))
  } finally {
    await game.close()
  }
})

function median(samples: number[]) {
  expect(samples).toHaveLength(50)
  const sorted = samples.toSorted((one, two) => one - two)
  return (sorted[24]! + sorted[25]!) / 2
}

test('8192 points stay within the build and tick budgets', async ({ page }) => {
  const points = floor.areas.flatMap((area) => area.loops2D).reduce((sum, loop) => sum + loop.length, 0)
  expect(points + 2 * (floor.walls2D.length + floor.doors2D.length + floor.lines2D.length)).toBe(8192)
  const game = await uiGame()
  try {
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.url + '&measure-map')
    await expect(page.locator('.hud .drawing > svg image')).toHaveCount(1)
    await expect(page.locator('.hud .drawing > svg path')).toHaveCount(0)
    await page.waitForFunction(() => 'measureMap' in window)
    const result = await page.evaluate(
      (file) => (window as Window & typeof globalThis & { measureMap: typeof measureMap }).measureMap(file),
      geometry,
    )
    expect(result.transforms).toBe(1000)
    expect(result.unexpected).toBe(0)
    expect(result.markerCount).toBe(2)
    const build = median(result.builds)
    const update = median(result.updates)
    console.log('8192 points, milliseconds (min, median, max)', {
      build: [Math.min(...result.builds), build, Math.max(...result.builds)],
      update: [Math.min(...result.updates), update, Math.max(...result.updates)],
    })
    expect(build).toBeLessThan(8)
    expect(update).toBeLessThan(1)
  } finally {
    await game.close()
  }
})

test('map markers share a drawing but only the Map tab has individual buttons', async ({ page }) => {
  const hall = { ...floor, areas: [{ ...floor.areas[0]!, room: 'smith' }] }
  const game = await uiGame(false, { ...geometry, floors: [hall] })
  try {
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.url + '&markers')
    const mini = page.locator('.hud button:has(.drawing)')
    await expect(mini.locator('button')).toHaveCount(0)
    await expect(mini.locator('.drawing > b')).toHaveCount(8)
    await expect(mini.locator("[data-kind='room']")).toHaveText('Smith')
    await expect(mini.locator("[data-kind='waypoint']")).toHaveCSS('width', '10px')
    await expect(mini.locator("[data-kind='waypoint']")).toHaveCSS('pointer-events', 'none')
    await mini.click()
    const drawing = page.locator('.game-screen .drawing')
    const button = (name: string) => drawing.getByRole('button', { name, exact: true })
    await expect(drawing.locator('button')).toHaveCount(8)
    await expect(drawing.locator("[data-kind='player']")).toHaveAccessibleName('You')
    await expect(button('Smith')).toHaveText('Smith')
    await expect(button('Forge').locator('svg path')).toHaveCount(1)
    const offset = await button('Forge').evaluate((element) => {
      const group = element.parentElement!.querySelector('g')!
      const checkpoint = new DOMPoint(160, 270).matrixTransform(group.getScreenCTM()!)
      const box = element.getBoundingClientRect()
      return Math.hypot(box.left + box.width / 2 - checkpoint.x, box.top + box.height / 2 - checkpoint.y)
    })
    expect(offset).toBeLessThanOrEqual(0.5)
    await expect(button('East gate').locator('img')).toHaveCount(1)
    await expect(button('North gate').locator('circle')).toHaveCount(1)
    await expect(button('Ore').locator('svg')).toHaveAttribute('stroke', 'currentColor')
    await expect(button('Ore').locator('path')).toHaveCount(1)
    await expect(button('Coins').locator('circle')).toHaveCount(1)
    await expect(drawing.locator("[data-kind='goal'] svg")).toHaveCSS('stroke', 'rgb(90, 61, 10)')
    const sizes = await drawing
      .locator('button')
      .evaluateAll((buttons) =>
        buttons.map((one) => [one.getBoundingClientRect().width, one.getBoundingClientRect().height]),
      )
    expect(sizes.every(([width, height]) => width === 44 && height === 44)).toBe(true)
    await button('Forge').click()
    await expect(page.locator('.game-screen article')).toBeVisible()
  } finally {
    await game.close()
  }
})
