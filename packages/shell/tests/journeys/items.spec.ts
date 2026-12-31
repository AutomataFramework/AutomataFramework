import { firstPlaces } from '../../src/touch-layout/places.ts'
import {
  test,
  expect,
  framed,
  open,
  padStandIn,
  padHold,
  frames,
  padPress,
  screenIs,
  changeFile,
} from '../lib/fixture.ts'
import { addPack } from '../lib/pack.ts'
import { keep } from '../lib/notice-page.ts'
import { checkSelectContrast } from '../lib/select-contrast.ts'
import { tick } from '../lib/game-pieces.ts'
for (const play of ['slow', 'hold']) {
  test(`B36–B40 and B78 · Inventory, Equipment and Quick items ${play}`, async ({ page, served }, info) => {
    const copy = await framed(served.built, {})
    try {
      addPack(copy.dir, play)
      await page.clock.install()
      await open(page, copy.url, '?pack&touch')
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const shoot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
      const quick = button('Quick items')
      await expect(quick).toBeVisible()
      await shoot('quick')
      if (info.project.use.hasTouch) await quick.tap()
      else await quick.click()
      const wheel = page.getByRole('dialog', { name: 'Quick items' })
      await expect(wheel).toBeVisible()
      await shoot('wheel')
      await page.clock.pauseAt(new Date(Date.now() + 1000))
      const before = await tick(page)
      await page.clock.runFor(1000)
      expect(Math.abs((await tick(page)) - before - (play === 'slow' ? 15 : 0))).toBeLessThan(3)
      await page.clock.resume()
      const target = wheel.getByRole('button', { name: /×5/ })
      const size = await target.boundingBox()
      expect(Math.min(size!.width, size!.height)).toBeGreaterThanOrEqual(44)
      if (info.project.use.hasTouch) {
        const centre = await wheel.locator('section').boundingBox()
        const pointer = { pointerType: 'touch', pointerId: 2 }
        await wheel.dispatchEvent('pointerdown', {
          ...pointer,
          clientX: centre!.x + centre!.width / 2,
          clientY: centre!.y + centre!.height / 2,
        })
        const end = { ...pointer, clientX: size!.x + 22, clientY: size!.y + 22 }
        await wheel.dispatchEvent('pointermove', end)
        await expect(target).toHaveAttribute('aria-pressed', 'true')
        await wheel.dispatchEvent('pointerup', end)
      } else await target.click()
      await expect(wheel).toHaveCount(0)
      await expect(quick.locator('b')).toBeVisible()
      await expect(quick.locator('b')).toHaveCount(0, { timeout: 6500 })
      await expect(quick).toBeVisible()
      await button('Select').hover()
      await page.mouse.down()
      await frames(page, 32)
      await expect(wheel).toHaveCount(0)
      await expect(page.locator('.game-screen')).toHaveCount(0)
      await page.mouse.up()
      await shoot('inventory')
      await checkSelectContrast(page.locator('[data-part=chip]').first())
      const tabs = page.locator('.game-screen .items')
      await tabs.getByRole('button', { name: 'Equipment · Inventory', exact: true }).click()
      await expect(tabs.getByRole('option', { name: /×4/ })).toHaveCount(0)
      await tabs.getByRole('button', { name: 'All', exact: true }).click()
      await page.getByRole('option', { name: /×4/ }).click()
      const detail = tabs.locator('[data-part=detail]')
      await expect(tabs.getByRole('dialog')).toHaveCount(0)
      await button('Use').click()
      await expect(detail).toContainText('×3')
      await button('Drop').click()
      await expect(detail).toContainText('×2')
      await page.getByRole('tab', { name: 'Equipment' }).click()
      await page.getByRole('button', { name: /Nothing worn/ }).click()
      await button('Equip').first().click()
      await expect(page.getByText(/2 → 5/)).toBeVisible()
      await shoot('equipment')
      await button('Equip').click()
      await expect(page.getByText(/5 → 2/)).toBeVisible()
      await button('Take off').click()
      await expect(page.getByRole('button', { name: /Nothing worn/ })).toBeVisible()
    } finally {
      await copy.close()
    }
  })
}

test('B37 and B78 · stick picks, centre cancels and short pads stay apart', async ({ page, served }, info) => {
  const copy = await framed(served.built, {})
  try {
    addPack(copy.dir, 'hold')
    await padStandIn(page)
    await open(page, copy.url, '?pack&touch')
    const wheel = page.getByRole('dialog', { name: 'Quick items' })
    await page.keyboard.down('q')
    await expect(wheel).toBeVisible()
    await page.keyboard.up('q')
    await expect(wheel).toHaveCount(0)
    await padHold(page, 4, true)
    await expect(wheel).toBeVisible()
    await padHold(page, 12, true)
    await expect(wheel.getByRole('button', { name: /×5/ })).toHaveAttribute('aria-pressed', 'true')
    await padHold(page, 4, false)
    await padHold(page, 12, false)
    await expect(wheel).toHaveCount(0)
    for (const height of [183, 212]) {
      // oxlint-disable-next-line no-await-in-loop -- check both heights in the same game
      await test.step(String(height), async () => {
        await page.setViewportSize({ width: 640, height })
        await frames(page)
        const pads = await page.locator('.touch .pad.button').evaluateAll((nodes) =>
          nodes.map((node) => {
            const rect = node.getBoundingClientRect()
            return [innerWidth - rect.x - rect.width / 2, innerHeight - rect.y - rect.height / 2, rect.width]
          }),
        )
        expect(pads).toEqual([
          [36, 36, 56],
          [130, 38, 60],
          [202, 81, 60],
          height === 183 ? [274, 141, 60] : [140, 153, 60],
        ])
        await page.screenshot({ path: info.outputPath('pads-' + height + '.png') })
        await page.locator('[data-quick]').click()
        await expect(wheel.getByRole('button', { name: /×4/ })).toBeVisible()
        await wheel.locator('section').click()
        await page.getByRole('button', { name: 'Select', exact: true }).click()
        const chips = page.locator('[data-part=chips]')
        await chips.getByRole('button', { name: 'Food' }).click()
        await expect(page.getByRole('option', { name: /Bread ×4/ })).toBeVisible()
        const gear = chips.getByRole('button', { name: 'Equipment' })
        await gear.click()
        await expect(gear).toHaveAttribute('aria-pressed', 'true')
        await expect(page.getByRole('option', { name: /Bread/ })).toHaveCount(0)
        await page.getByRole('button', { name: 'Close', exact: true }).click()
        await expect(wheel).toHaveCount(0)
      })
    }
  } finally {
    await copy.close()
  }
})

for (const pad of [true, false]) {
  test(`B35–37 · short Inventory by ${pad ? 'pad' : 'keys'} with a persistent badge`, async ({ page, served }) => {
    const copy = await framed(served.built, {})
    try {
      await page.setViewportSize({ width: 640, height: 183 })
      await keep(page, { hudMode: 1, language: 'en' })
      if (pad) await padStandIn(page)
      addPack(copy.dir)
      await open(page, copy.url, '?pack&touch')
      await expect(page.locator('[data-quick] b')).toHaveText('×5')
      const press = (key: string, button: number) => (pad ? padPress(page, button) : page.keyboard.press(key))
      const left = () => press('ArrowLeft', 14)
      const right = () => press('ArrowRight', 15)
      const accept = () => press('Enter', 0)
      await press('i', 8)
      const bread = page.getByRole('option', { name: /Bread ×5/ })
      await expect(bread).toHaveAttribute('aria-selected', 'true')
      await expect(page.getByRole('button', { name: 'All', exact: true })).toBeFocused()
      await right()
      const food = page.getByRole('button', { name: 'Food' })
      await expect(food).toBeFocused()
      await accept()
      await expect(food).toHaveAttribute('aria-pressed', 'true')
      await right()
      await right()
      await expect(bread).toBeFocused()
      await accept()
      await expect(page.getByRole('button', { name: 'Use', exact: true })).toBeFocused()
      await right()
      await expect(page.getByRole('button', { name: 'Drop' })).toBeFocused()
      await left()
      await expect(page.getByRole('button', { name: 'Use', exact: true })).toBeFocused()
      await left()
      await expect(bread).toBeFocused()
      await press('Escape', 1)
      await expect(page.locator('[data-part=menu]')).toHaveCount(0)
    } finally {
      await copy.close()
    }
  })
}

test('B40 · Spanish large type keeps the grid, card and gear controls apart', async ({ page, served }) => {
  const copy = await framed(served.built, {})
  try {
    await page.setViewportSize({ width: 360, height: 640 })
    await keep(page, { language: 'es', textSize: 2, contrast: 2, readableFont: true })
    addPack(copy.dir)
    changeFile(copy.dir, 'items.json', (file) => {
      const items = file.items as Record<string, unknown>[]
      items.push({ ...items[2], id: 'other', stats: { power: 7 } })
      return file
    })
    await open(page, copy.url, '?pack&touch')
    await page.locator('[data-action=menu]').click()
    const bag = page.locator('[data-part=menu-body]')
    const filters = await bag.locator('[data-part=chips]').boundingBox()
    const bread = bag.getByRole('option', { name: /Pan ×5/ })
    expect((await bread.boundingBox())!.y).toBeGreaterThan(filters!.y + filters!.height)
    const wholeName = async () => {
      await bag.getByRole('option', { name: /Estrella/ }).click()
      const star = bag.locator('[data-part=detail] strong')
      await expect(star).toContainText('Estrella')
      expect(
        await star.evaluate((node) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return range.getClientRects().length === 1 && node.scrollWidth <= node.clientWidth
        }),
      ).toBe(true)
    }
    await wholeName()
    await bread.click()
    await expect(bag.getByRole('button', { name: 'Soltar' })).toBeInViewport({ ratio: 1 })
    await page.setViewportSize({ width: 640, height: 183 })
    await frames(page)
    await expect(bag.getByRole('button', { name: 'Soltar' })).toBeInViewport({ ratio: 1 })
    await wholeName()
    await expect(bag.getByRole('button', { name: 'Usar' })).toBeInViewport({ ratio: 1 })
    await page.setViewportSize({ width: 360, height: 640 })
    await frames(page)
    await page.getByRole('tab').nth(1).click()
    const grid = page.locator('[data-pack]')
    await grid.locator('nav button').first().click()
    const equip = grid.getByRole('button', { name: 'Equipar', exact: true }).first()
    await expect(equip).toBeInViewport({ ratio: 1 })
    expect(await equip.evaluate((node) => node.getBoundingClientRect().right)).toBeLessThanOrEqual(348)
    await equip.click()
    await expect(grid.getByText(/2 → 5/)).toBeVisible()
    await page.setViewportSize({ width: 640, height: 183 })
    await frames(page)
    await equip.scrollIntoViewIfNeeded()
    await expect(equip).toBeInViewport({ ratio: 1 })
    const candidates = grid.locator('article')
    const wholeRows = async () => {
      const list = await grid.locator('section > div').first().boundingBox()
      const visible = await candidates.evaluateAll(
        (nodes, rect) =>
          nodes.map((node) => {
            const row = node.getBoundingClientRect()
            return [
              Math.max(0, Math.min(rect.y + rect.height, row.bottom) - Math.max(rect.y, row.top)),
              node.scrollWidth <= node.clientWidth,
            ]
          }),
        list!,
      )
      expect(visible).toEqual([
        [44, true],
        [44, true],
        [0, true],
      ])
      await expect(grid.getByRole('img', { name: 'Fila 1 de 3' })).toBeVisible()
    }
    await wholeRows()
    await equip.focus()
    await expect(grid.locator('header')).toContainText('2 → 5')
    const track = await grid.locator('.scroll-bar').boundingBox()
    const box = await equip.boundingBox()
    expect(track!.x - box!.x - box!.width).toBeGreaterThanOrEqual(8)
    await page.setViewportSize({ width: 640, height: 212 })
    await frames(page)
    await wholeRows()
    await candidates.last().locator('button').focus()
    await expect(grid.locator('header')).toContainText('2 → 7')
    await expect(grid.getByRole('img', { name: 'Fila 2 de 3' })).toBeVisible()
  } finally {
    await copy.close()
  }
})

test('B37 · eight quick items have separate targets and disappear during replay', async ({ page, served }) => {
  const copy = await framed(served.built, {})
  try {
    await page.setViewportSize({ width: 640, height: 183 })
    addPack(copy.dir)
    changeFile(copy.dir, 'items.json', (file) => {
      const items = file.items as Record<string, unknown>[]
      for (let i = 0; i < 6; i++) items.push({ ...items[0], id: 'slice' + i })
      return file
    })
    await open(page, copy.url, '?pack&touch')
    await page.locator('[data-quick]').click()
    const ring = page.getByRole('dialog', { name: 'Quick items' })
    const points = await ring
      .locator('button')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON() as DOMRect))
    expect(points).toHaveLength(8)
    for (const [i, point] of points.entries())
      for (const next of points.slice(i + 1))
        expect((point.x - next.x) ** 2 + (point.y - next.y) ** 2).toBeGreaterThanOrEqual(44 ** 2)
    await ring.locator('section').click()
    await page.evaluate(() =>
      window['__automata'].feedRuns([
        [95, [{ down: ['pointer'], sticks: { pointer: [300, 160] } }]],
        [60, [{ down: ['pointer'], sticks: { pointer: [420, 250] } }]],
        [400, [{ down: ['pointer'], sticks: { pointer: [520, 90] } }]],
      ]),
    )
    await screenIs(page, 'win')
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await expect(page.locator('.replay-bar')).toBeVisible()
    await expect(page.locator('[data-quick]')).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

for (const level of [0, 1, 2]) {
  test(`B37 · Quick items clears the sideways stick at size ${level}`, async ({ page, served }) => {
    const copy = await framed(served.built, {})
    try {
      const actions = ['move', 'jump', 'b', 'x', 'y'].map((id) => ({
        id,
        label: id,
        kind: id === 'move' ? ('stick' as const) : ('button' as const),
        keys: [],
        pad: [],
      }))
      await keep(page, { touch: firstPlaces(actions, 'sideways', level) })
      await page.setViewportSize({ width: 640, height: 360 })
      addPack(copy.dir)
      await open(page, copy.url, '?pack&touch')
      const stick = await page.locator('.touch .pad.stick').boundingBox()
      const quick = await page.locator('[data-quick]').boundingBox()
      expect(stick!.width).toBe(104 + 26 * level)
      expect(quick!.x - stick!.x - stick!.width).toBeGreaterThanOrEqual(12)
    } finally {
      await copy.close()
    }
  })
}
