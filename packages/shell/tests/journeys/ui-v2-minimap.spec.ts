import { changeFile } from '../lib/change-file.ts'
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
  await expect(svg.locator('g[transform] path')).toHaveCount(5)
  await expect(svg.locator('[data-layer="route-under"]')).toHaveCount(1)
  await expect(svg.locator('[data-layer="route"]')).toHaveCount(1)
  await expect(svg.locator('rect, line, image')).toHaveCount(0)
  const error = await svg.evaluate(
    (element, { bounds, inset }) => {
      const drawing = element as SVGSVGElement
      const group = drawing.querySelector('g')!
      const local = group.getBBox()
      const scaleMatrix = drawing.getScreenCTM()!.inverse().multiply(group.getScreenCTM()!)
      const box = {
        x: local.x * scaleMatrix.a + scaleMatrix.e,
        y: local.y * scaleMatrix.d + scaleMatrix.f,
        width: local.width * scaleMatrix.a,
        height: local.height * scaleMatrix.d,
      }
      const { clientWidth, clientHeight } = drawing.parentElement!
      const tracking = drawing.closest('.hud') !== null
      const scale = tracking
        ? (clientWidth * 3) / bounds.width
        : Math.min((clientWidth - 2 * inset) / bounds.width, (clientHeight - 2 * inset) / bounds.height)
      const left = tracking ? clientWidth / 2 + (bounds.x - 48) * scale : (clientWidth - bounds.width * scale) / 2
      const top = tracking ? clientHeight / 2 + (bounds.y - 178) * scale : (clientHeight - bounds.height * scale) / 2
      const width = bounds.width * scale
      const height = bounds.height * scale
      return Math.max(
        Math.abs(box.width - width),
        Math.abs(box.height - height),
        Math.abs(box.x - left),
        Math.abs(box.y - top),
      )
    },
    { bounds: bounds2D, inset: padding },
  )
  expect(error).toBeLessThanOrEqual(0.5)
  await expect(svg.locator('[data-layer="floor"]')).toHaveCSS('fill-rule', 'evenodd')
  await expect(svg.locator('[data-layer="solid"]')).toHaveCSS('fill-rule', 'evenodd')
  return error
}

test('the minimap tracks the player while the Map screen fits the same five paths', async ({ page }) => {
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
    await expect(page.locator('.hud .drawing > svg g[transform] path')).toHaveCount(0)
    await expect(page.locator('.hud .drawing [data-layer="route"]')).toHaveAttribute('d', 'M48 178L1050 140')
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

test('the Map chip turns the floor and marker around the player at four headings', async ({ page }, info) => {
  const game = await uiGame(false, geometry)
  try {
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.url + '&radar')
    const mini = page.locator('.hud button:has(.drawing)')
    const drawing = mini.locator('.drawing')
    const chip = page.getByRole('button', { name: 'Rotate minimap' })
    const turn = async (on: boolean) => {
      await mini.click()
      await expect(chip).toHaveAttribute('aria-pressed', String(!on))
      await chip.click()
      await expect(chip).toHaveAttribute('aria-pressed', String(on))
      await page.locator('.game-screen [data-tab-bar] > button').last().click()
      await expect(mini).toBeVisible()
    }
    await expect(mini.locator('[data-kind="entity"]')).toBeVisible()
    // oxlint-disable no-await-in-loop -- one player changes heading and switches modes in the same game
    for (const rotating of [false, true]) {
      if (rotating) await turn(true)
      for (const [heading, east, down] of [
        [0, 32, -16],
        [90, -16, -32],
        [180, -32, 16],
        [-90, 16, 32],
      ] as const) {
        await page.evaluate((angle) => {
          document.documentElement.dataset['heading'] = String(angle)
        }, heading)
        const direction = rotating ? 0 : heading
        await expect(mini.locator(':scope > span')).toHaveCSS('rotate', direction + 'deg')
        await expect(mini.locator('[data-kind="player"] svg')).toHaveCSS('rotate', direction - 90 + 'deg')
        await expect(mini.getByText('N', { exact: true })).toHaveCount(rotating ? 1 : 0)
        await expect
          .poll(() =>
            drawing.evaluate(
              (root, offset) => {
                const box = root.getBoundingClientRect()
                const x = box.left + box.width / 2
                const y = box.top + box.height / 2
                const scale = box.width / 2 / (640 / 6)
                const center = (kind: string) => {
                  const rect = root.querySelector('[data-kind="' + kind + '"]')!.getBoundingClientRect()
                  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
                }
                const player = center('player')
                const entity = center('entity')
                const projected = new DOMPoint(80, 162).matrixTransform(root.querySelector('g')!.getScreenCTM()!)
                const targetX = x + offset.x * scale
                const targetY = y + offset.y * scale
                return Math.max(
                  Math.hypot(player.x - x, player.y - y),
                  Math.hypot(entity.x - targetX, entity.y - targetY),
                  Math.hypot(projected.x - targetX, projected.y - targetY),
                )
              },
              rotating ? { x: east, y: down } : { x: 32, y: -16 },
            ),
          )
          .toBeLessThanOrEqual(0.5)
        const angle = Math.atan2(-38, 1002) - ((rotating ? heading : 0) * Math.PI) / 180
        const chevron = mini.locator('[data-objective]')
        await expect(chevron).toBeVisible()
        const error = await chevron.evaluate((element, expected) => {
          const box = element.getBoundingClientRect()
          const frame = element.parentElement!
          const bounds = frame.getBoundingClientRect()
          const x = box.left + box.width / 2 - bounds.left - frame.clientLeft
          const y = box.top + box.height / 2 - bounds.top - frame.clientTop
          const inset = Math.min(x, y, frame.clientWidth - x, frame.clientHeight - y)
          const bearing = Math.atan2(y - frame.clientHeight / 2, x - frame.clientWidth / 2)
          const rotation = (parseFloat(getComputedStyle(element).rotate) * Math.PI) / 180
          return { inset, direction: Math.cos(bearing - expected), rotation: Math.cos(rotation - expected) }
        }, angle)
        expect(error.inset).toBeCloseTo(10, 1)
        expect(error.direction).toBeCloseTo(1, 4)
        expect(error.rotation).toBeCloseTo(1, 4)
        if (heading === 90)
          await mini.screenshot({ path: info.outputPath(rotating ? 'player-up.png' : 'north-up.png') })
      }
    }
    // oxlint-enable no-await-in-loop
    await turn(false)
    await expect(mini.getByText('N', { exact: true })).toHaveCount(0)
  } finally {
    await game.close()
  }
})

async function fogPixels(drawing: Locator, path: string) {
  const source = (await drawing.screenshot({ path, animations: 'disabled' })).toString('base64')
  return drawing.evaluate(async (root, data) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const paint = canvas.getContext('2d')!
    paint.drawImage(image, 0, 0)
    const bounds = root.getBoundingClientRect()
    function sample(x: number, y: number) {
      const left = Math.round(((x - bounds.left) * image.width) / bounds.width)
      const top = Math.round(((y - bounds.top) * image.height) / bounds.height)
      const pixels = paint.getImageData(left - 2, top - 2, 5, 5).data
      return [0, 1, 2].map((channel) => Math.max(...pixels.filter((_, index) => index % 4 === channel)))
    }
    const wall = root.querySelector<SVGPathElement>('[data-layer=wall]')!
    const point = new DOMPoint(154, 198).matrixTransform(wall.getScreenCTM()!)
    const player = root.querySelector('[data-kind=player]')!.getBoundingClientRect()
    return {
      wall: sample(point.x, point.y),
      player: sample(player.left + player.width / 2, player.top + player.height / 2),
    }
  }, source)
}

test('a walk reveals a masked wall while the player and navigation stay visible', async ({ page }, info) => {
  const hall = {
    ...floor,
    areas: [floor.areas[0]!],
    walls2D: [{ a2D: { x: 120, y: 198 }, b2D: { x: 190, y: 198 } }],
    doors2D: [],
    lines2D: [],
  }
  const game = await uiGame(false, { ...geometry, floors: [hall] })
  try {
    changeFile(game.built, 'config/controls.json', (controls) => ({
      ...controls,
      actions: [
        ...(controls['actions'] as unknown[]),
        {
          id: 'move',
          kind: 'stick',
          label: 'move',
          keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
          pad: [],
          touch: false,
        },
      ],
    }))
    changeFile(game.built, 'town.json', (town) => ({
      ...town,
      source: { type: 'geometry', geometry: 'plan' },
      fog: { mode: 'radius', radius: 56 },
      places: [{ id: 'east', name: 'eastGate', legend: 'gates', position2D: { x: 190, y: 178 }, found: true }],
    }))
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
    await open(page, game.url + '&radar&markers')
    await page.addStyleTag({ content: '.drawing { --map-fog: #0000ff; --map-wall: #ff0000; --map-player: #00ff00; }' })
    const mini = page.locator('.hud button:has(.drawing)')
    const drawing = page.locator('.game-screen .drawing')
    async function inspect(name: string) {
      await expect(mini.locator('mask')).toHaveCount(1)
      await expect(mini.locator(':scope > span')).toBeVisible()
      await expect(mini.locator('[data-objective]')).toBeVisible()
      await expect(
        mini.locator(
          '[mask] :is([data-kind=player], [data-layer^=route], [data-kind=waypoint], [data-objective], span)',
        ),
      ).toHaveCount(0)
      await mini.click()
      await expect(drawing.locator('[mask] [data-layer=wall]')).toHaveCount(1)
      await expect(drawing.locator('mask path')).toHaveCount(1)
      await expect(
        drawing.locator('[mask] :is([data-kind=player], [data-layer^=route], [data-kind=waypoint])'),
      ).toHaveCount(0)
      await expect(drawing.locator('[data-kind=waypoint]')).toBeVisible()
      await expect(drawing.locator('[data-layer=route]')).toBeVisible()
      await frames(page, 4)
      const pixels = await fogPixels(drawing, info.outputPath(name + '.png'))
      expect(pixels.player[1]).toBeGreaterThan(240)
      return pixels.wall
    }
    expect(await inspect('before')).toEqual([0, 0, 255])
    await expect(drawing.getByRole('button', { name: 'East gate' })).toHaveCount(0)
    await page.locator('.game-screen [data-tab-bar] > button').last().click()
    await expect(mini).toBeVisible()
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction(() => {
      const route = document.querySelector('.hud [data-layer=route]')?.getAttribute('d')
      return route && parseFloat(route.slice(1)) >= 240
    })
    await page.keyboard.up('ArrowRight')
    const wall = await inspect('after')
    expect(wall[0]).toBeGreaterThan(200)
    await expect(drawing.locator('[mask] [data-kind=place]')).toBeVisible()
    await drawing.getByRole('button', { name: 'East gate' }).click()
    await expect(page.locator('.game-screen article')).toBeVisible()
  } finally {
    await game.close()
  }
})

async function markerCenters(drawing: Locator, picture: boolean) {
  const surface = drawing.locator(picture ? 'image' : '[data-layer=floor]')
  await expect(surface).toBeVisible()
  if (picture) await expect(surface).toHaveAttribute('preserveAspectRatio', 'none')
  await frames(drawing.page(), 4)
  return surface.evaluate((element, bounds) => {
    const layer = element as SVGGraphicsElement
    const box = layer.getBBox()
    const matrix = layer.getScreenCTM()!
    const root = layer.closest('.drawing')!
    function center(kind: string, x: number, y: number) {
      const rect = root.querySelector('[data-kind="' + kind + '"]')!.getBoundingClientRect()
      const left = rect.left + rect.width / 2
      const top = rect.top + rect.height / 2
      const expected = new DOMPoint(
        box.x + ((x - bounds.x) / bounds.width) * box.width,
        box.y + ((y - bounds.y) / bounds.height) * box.height,
      ).matrixTransform(matrix)
      return { left, top, error: Math.hypot(left - expected.x, top - expected.y) }
    }
    return [center('player', 48, 178), center('entity', 80, 162)]
  }, bounds2D)
}

test('pictures and vectors align markers within half a pixel on the Map and both minimap headings', async ({
  page,
}) => {
  await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
  async function measure(picture: boolean) {
    const game = await uiGame(false, geometry)
    try {
      changeFile(game.built, 'town.json', (town) => ({
        ...town,
        bounds2D,
        source: { type: 'geometry', geometry: 'plan' },
        picture: picture ? 'spark' : undefined,
      }))
      await open(page, game.url + '&radar')
      await page.evaluate(() => {
        document.documentElement.dataset['heading'] = '90'
      })
      const mini = page.locator('.hud button:has(.drawing)')
      const drawing = mini.locator('.drawing')
      await expect(mini.locator(':scope > span')).toHaveCSS('rotate', '90deg')
      const north = await markerCenters(drawing, picture)
      await mini.click()
      const screen = page.locator('.game-screen')
      await expect(screen.locator('aside [data-part=chip]')).toHaveText(['Rotate minimap'])
      const fitted = await markerCenters(screen.locator('.drawing'), picture)
      await screen.getByRole('button', { name: 'Rotate minimap' }).click()
      await screen.locator('[data-tab-bar] > button').last().click()
      await expect(mini.getByText('N', { exact: true })).toBeVisible()
      return [...north, ...fitted, ...(await markerCenters(drawing, picture))]
    } finally {
      await game.close()
    }
  }
  const vectors = await measure(false)
  const pictures = await measure(true)
  const offsets = pictures.map(({ left, top, error }, index) => {
    const other = vectors[index]!
    return Math.max(error, other.error, Math.hypot(left - other.left, top - other.top))
  })
  console.log('Maximum marker error (px)', Math.max(...offsets))
  expect(Math.max(...offsets)).toBeLessThanOrEqual(0.5)
})

const level = (id: string, from: number, room: string, x: number) => ({
  ...floor,
  id,
  from,
  to: from + 4,
  areas: [{ id, room, kind: 'floor' as const, loops2D: [rectangle(x, 120, 80, 80)] }],
})

test('floor chips switch paths, pictures and rooms and Find me restores the player floor', async ({ page }, info) => {
  const floors = [level('roof', 4, 'smith', 320), level('hall', 0, 'forge', 120)]
  await prepareScene(page, { frame: 'desk', view: 'hud', context: 'talk' })
  async function check(pictures: boolean) {
    const game = await uiGame(false, { ...geometry, floors })
    try {
      if (pictures)
        changeFile(game.built, 'town.json', (town) => ({
          ...town,
          bounds2D,
          floors: [
            { id: 'roof', from: 4, to: 8, picture: 'boot', label: 'shops' },
            { id: 'hall', from: 0, to: 4, picture: 'spark' },
          ],
        }))
      await open(page, game.url)
      const mini = page.locator('.hud button:has(.drawing)')
      await mini.click()
      const screen = page.locator('.game-screen')
      const chips = screen.locator('aside [data-part=chip]')
      await expect(chips).toHaveText(['Rotate minimap', 'hall', pictures ? 'Shops' : 'roof'])
      const lower = chips.nth(1)
      const upper = chips.nth(2)
      for (const size of await chips.evaluateAll((buttons) =>
        buttons.map((button) => {
          const { width, height } = button.getBoundingClientRect()
          return Math.min(width, height)
        }),
      ))
        expect(size).toBeGreaterThanOrEqual(44)
      async function checkLevel(high: boolean) {
        await expect(lower).toHaveAttribute('aria-pressed', String(!high))
        await expect(upper).toHaveAttribute('aria-pressed', String(high))
        await expect(screen.locator('[data-kind=room]')).toHaveText(high ? 'Smith' : 'Forge')
        if (pictures) {
          await expect(screen.locator('.drawing image')).toHaveAttribute('href', high ? /boot\.png/ : /spark\.png/)
          await expect(screen.locator('[data-layer=floor]')).toHaveCount(0)
        } else {
          await expect(screen.locator('[data-layer=floor]')).toHaveAttribute('d', high ? /^M320 120/ : /^M120 120/)
        }
      }
      await checkLevel(false)
      await upper.click()
      await checkLevel(true)
      await screen.screenshot({ path: info.outputPath(pictures ? 'pictures.png' : 'vectors.png') })
      await screen.getByRole('button', { name: 'Find me' }).click()
      await checkLevel(false)
    } finally {
      await game.close()
    }
  }
  await check(false)
  await check(true)
})
