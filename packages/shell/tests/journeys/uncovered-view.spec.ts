import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Page } from '@playwright/test'
import {
  changeFile,
  expect,
  frames,
  open,
  openSection,
  ownCopy,
  padStandIn,
  reopened,
  screenIs,
  test,
  withSixButtons,
} from '../lib/fixture.ts'

const send = (page: Page, ...events: string[]) =>
  page.evaluate((names) => {
    for (const name of names) window['__automata'].send(name)
  }, events)
async function play(page: Page) {
  await send(page, 'skip', 'new-game')
  await screenIs(page, 'play')
  await page.evaluate(() => document.fonts.ready.then(() => true))
  await frames(page, 4)
}

const view = (page: Page) => page.evaluate(() => window['__automata'].view())

/** Use the exact origin. view.left and view.top include partial pixels at the canvas edges. */
async function measured(page: Page) {
  const result = await page.evaluate(() => {
    const { origin, scale, uncovered, canvas } = window['__automata'].view()
    const root = document.querySelector('[data-automata=box]')!
    const box = root.getBoundingClientRect()
    const left = box.left + origin[0] + uncovered.left * scale
    const top = box.top + origin[1] + uncovered.top * scale
    const right = box.left + origin[0] + uncovered.right * scale
    const bottom = box.top + origin[1] + uncovered.bottom * scale
    const all = (selector: string) =>
      Array.from(root.querySelectorAll(selector), (part) => part.getBoundingClientRect())
    const pads = all('.pad')
    const chips = all('.hud .chip:not(.temporary), .film-buttons button')
    const gaps = [...pads, ...chips].map((part) =>
      Math.max(part.left - right, left - part.right, part.top - bottom, top - part.bottom),
    )
    return {
      pads: pads.length,
      chips: chips.length,
      gaps,
      top,
      bottom,
      area: (right - left) * (bottom - top),
      scale,
      borders: [
        left - canvas.left,
        top - canvas.top,
        canvas.left + canvas.width - right,
        canvas.top + canvas.height - bottom,
      ],
      below: box.bottom - bottom,
    }
  })
  expect(result.area).toBeGreaterThan(0)
  expect(Math.min(...result.borders)).toBeGreaterThanOrEqual(-0.001)
  expect(result.chips).toBeGreaterThan(0)
  expect(Math.min(...result.gaps)).toBeGreaterThanOrEqual(7.99)
  return result
}

test('G5: bigger controls leave less room upright and sideways', async ({ page, served }, info) => {
  const copy = await withSixButtons(served.built)
  try {
    const { width, height } = page.viewportSize()!
    const size = { width: Math.min(width, height), height: Math.max(width, height) }
    async function both(level: number) {
      const areas = []
      for (const viewport of [size, { width: size.height, height: size.width }]) {
        // oxlint-disable-next-line no-await-in-loop -- turn the same screen
        await page.setViewportSize(viewport)
        // oxlint-disable-next-line no-await-in-loop
        await frames(page, 5)
        // oxlint-disable-next-line no-await-in-loop
        const room = await measured(page)
        expect(room.pads).toBe(7)
        areas.push(room.area)
        // oxlint-disable-next-line no-await-in-loop
        await page.screenshot({ path: info.outputPath(`level-${level}-${viewport.width}.png`) })
      }
      return areas
    }
    await page.setViewportSize(size)
    await open(page, copy.url, '?touch')
    await play(page)
    const before = await both(0)
    await page.reload()
    await reopened(page)
    await send(page, 'skip', 'settings', 'accessibility')
    await openSection(page, 'Quick help')
    await page.getByRole('switch', { name: /^Help with buttons/ }).click()
    await page.reload()
    await reopened(page)
    await play(page)
    const after = await both(2)
    after.forEach((area, index) => expect(area).toBeLessThan(before[index]!))
  } finally {
    await copy.close()
  }
})

test('G5: no touch controls with a gamepad or a computer keyboard', async ({ page, game }, info) => {
  await padStandIn(page)
  await open(page, game)
  await play(page)
  const before = await measured(page)
  if (info.project.name === 'computer') {
    expect(before.pads).toBe(0)
    expect(before.below).toBeLessThan(before.scale)
    return
  }
  expect(before.pads).toBe(2)
  const next = await page.evaluate(async () => {
    const button = navigator.getGamepads()[0]!.buttons[0]!
    Object.assign(button, { pressed: true, value: 1 })
    await new Promise(requestAnimationFrame)
    Object.assign(button, { pressed: false, value: 0 })
    return window['__automata'].view().uncovered
  })
  await expect(page.locator('.pad')).toHaveCount(0)
  expect((await view(page)).uncovered).toEqual(next)
  expect((await measured(page)).area).toBeGreaterThan(before.area)
})

test('G6: pause and resume keep the last measured play area', async ({ page, game }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await open(page, game, '?touch')
  await play(page)
  const before = await view(page)
  await send(page, 'pause')
  await screenIs(page, 'pause')
  await frames(page, 5)
  expect((await view(page)).uncovered).toEqual(before.uncovered)
  await send(page, 'resume')
  await screenIs(page, 'play')
  await frames(page, 5)
  const after = await view(page)
  expect(after.uncovered).toEqual(before.uncovered)
  expect(after.searches).toBe(before.searches)
})

test('G6: resuming into play without a HUD gives the same area as starting there', async ({ page, game }) => {
  let startBare = false
  await page.route('**/screens/flow.json', async (route) => {
    const response = await route.fetch()
    const flow = (await response.json()) as { screens: Record<string, { play?: boolean; on: Record<string, string> }> }
    flow.screens.bare = { play: true, on: { pause: 'pause', win: 'win', lose: 'lose' } }
    flow.screens.pause!.on.resume = 'bare'
    if (startBare) flow.screens.menu!.on['new-game'] = 'bare'
    await route.fulfill({ response, json: flow })
  })
  await page.setViewportSize({ width: 640, height: 360 })
  await open(page, game, '?touch')
  await play(page)
  const withHud = (await view(page)).uncovered
  await send(page, 'pause')
  await screenIs(page, 'pause')
  await frames(page, 5)
  expect((await view(page)).uncovered).toEqual(withHud)
  await send(page, 'resume')
  await screenIs(page, 'bare')
  await frames(page, 5)
  await expect(page.locator('.hud')).toHaveCount(0)
  const resumed = (await view(page)).uncovered

  startBare = true
  await page.reload()
  await reopened(page)
  await send(page, 'skip', 'new-game')
  await screenIs(page, 'bare')
  await frames(page, 5)
  const fresh = (await view(page)).uncovered
  expect(fresh).not.toEqual(withHud)
  expect(resumed).toEqual(fresh)
})

async function switchingHud(page: Page, copy: { dir: string; url: string }) {
  changeFile(copy.dir, 'automata.json', (file) => ({
    ...file,
    content: [...(file.content as unknown[]), { kind: 'hud', id: 'tall', path: 'screens/tall.json' }],
  }))
  const time = { type: 'text', label: 'time', shows: 'game.seconds', where: 'top-right' }
  writeFileSync(
    join(copy.dir, 'screens/tall.json'),
    JSON.stringify({
      format: 1,
      kind: 'hud',
      id: 'tall',
      items: [time, time],
    }),
  )
  changeFile(copy.dir, 'screens/flow.json', (file) => {
    const screens = file.screens as Record<string, { on: Record<string, string> }>
    const on = { ...screens.play!.on, 'to-bare': 'bare', 'to-tall': 'tall', 'to-play': 'play' }
    return {
      ...file,
      screens: { ...screens, play: { hud: 'hud', on }, bare: { play: true, on }, tall: { hud: 'tall', on } },
    }
  })
  await page.setViewportSize({ width: 640, height: 360 })
  await open(page, copy.url, '?touch')
  await play(page)
}

test('G6: switching directly to bare play drops the HUD and its band immediately', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  try {
    await switchingHud(page, copy)
    const before = await view(page)
    const immediate = await page.evaluate(() => {
      window['__automata'].send('to-bare')
      return window['__automata'].view().uncovered
    })
    await screenIs(page, 'bare')
    await frames(page, 5)
    expect(await page.locator('.hud').count()).toBe(0)
    const bare = (await view(page)).uncovered
    expect(bare).toEqual({ left: 0, top: 0, right: 640, bottom: 224 })
    expect(immediate).toEqual(bare)
    await send(page, 'to-play')
    await frames(page, 5)
    await measured(page)
    expect((await view(page)).uncovered).toEqual(before.uncovered)
    // Two flow events can run in the same task, before the page has drawn bare play.
    await send(page, 'to-bare', 'to-play')
    await frames(page, 5)
    await measured(page)
    expect((await view(page)).uncovered).toEqual(before.uncovered)
  } finally {
    await copy.close()
  }
})

test('G6: switching between two play HUDs replaces the measured band in both directions', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  try {
    await switchingHud(page, copy)
    const before = await measured(page)
    await send(page, 'to-tall')
    await screenIs(page, 'tall')
    await frames(page, 5)
    expect(await page.locator('.top-right .chip').count()).toBe(2)
    const tall = await measured(page)
    expect(tall.top).toBeGreaterThan(before.top)
    await send(page, 'to-play')
    await frames(page, 5)
    expect((await measured(page)).top).toBe(before.top)
    await send(page, 'to-bare', 'to-tall')
    await frames(page, 5)
    expect((await measured(page)).top).toBe(tall.top)
  } finally {
    await copy.close()
  }
})

test('G4: moving the stick to the bottom middle changes the clear rectangle', async ({ page, game }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await open(page, game, '?touch')
  await play(page)
  const before = (await view(page)).uncovered
  await send(page, 'pause', 'settings', 'controls', 'move-controls')
  await screenIs(page, 'move-controls')
  await frames(page, 5)
  expect((await view(page)).uncovered).toEqual(before)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await screenIs(page, 'controls')
  await frames(page, 5)
  expect((await view(page)).uncovered).toEqual(before)
  await send(page, 'move-controls')
  await screenIs(page, 'move-controls')
  const stick = page.locator('button.pad.stick')
  const at = (await stick.boundingBox())!
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
  await page.mouse.down()
  await page.mouse.move(320, 300, { steps: 5 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await screenIs(page, 'controls')
  await send(page, 'back', 'back', 'resume')
  await screenIs(page, 'play')
  await frames(page, 5)
  expect((await view(page)).uncovered).not.toEqual(before)
  expect((await measured(page)).pads).toBe(2)
})

test('G8: no search over 600 frames with unchanged boxes', async ({ page, game }) => {
  await open(page, game, '?touch')
  await play(page)
  const first = await view(page)
  expect(first.searches).toBeGreaterThan(0)
  await frames(page, 600)
  expect((await view(page)).searches).toBe(first.searches)
  await screenIs(page, 'play')
})

test('G2: a pixel-art picture with side bars bounds the search even with a notch', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  try {
    changeFile(copy.dir, 'automata.json', (file) => ({
      ...file,
      grows: 'none',
      content: [...(file.content as unknown[]), { id: 'theme', kind: 'theme', path: 'config/theme.json' }],
    }))
    writeFileSync(
      join(copy.dir, 'config/theme.json'),
      JSON.stringify({ format: 1, id: 'theme', kind: 'theme', pixelArt: true }),
    )
    await page.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () =>
        document.documentElement.style.setProperty('--automata-safe-left', '47px'),
      ),
    )
    await page.setViewportSize({ width: 900, height: 400 })
    await open(page, copy.url)
    await play(page)
    await page.keyboard.press('ArrowRight')
    await frames(page)
    const room = await measured(page)
    const now = await view(page)
    expect(now.canvas.width).toBe(640)
    expect(now.canvas.left).toBeGreaterThan(47)
    expect(now.scale).toBe(1)
    expect(room.borders[0]).toBeLessThan(1)
    expect(room.borders[2]).toBeLessThan(1)
  } finally {
    await copy.close()
  }
})

test('G6: one top band stays still on the first row and moves once for a second row', async ({ page, game }) => {
  await page.setViewportSize({ width: 820, height: 480 })
  await open(page, game)
  await play(page)
  const first = await view(page)
  const slot = page.locator('.slot.top')
  // Stand in for a words chip until G-2 supplies one. Exercise the real slot observer and CSS.
  await slot.evaluate((element) => {
    const chip = document.createElement('span')
    chip.className = 'chip text'
    chip.textContent = 'Go'
    element.replaceChildren(chip)
  })
  await frames(page)
  expect((await view(page)).uncovered).toEqual(first.uncovered)
  await slot.locator('.chip').evaluate((chip) => (chip.textContent = 'Go home'))
  await frames(page)
  expect((await view(page)).searches).toBe(first.searches)
  await slot.evaluate((element) => element.append(element.firstElementChild!.cloneNode(true)))
  await frames(page)
  const second = await view(page)
  expect(second.searches).toBe(first.searches + 1)
  expect(second.uncovered.top).toBeGreaterThan(first.uncovered.top)
  await measured(page)
  await slot.evaluate((element) => element.lastElementChild!.remove())
  await frames(page)
  expect((await view(page)).uncovered).toEqual(first.uncovered)
  await slot.evaluate((element) => element.replaceChildren())
  await frames(page)
  expect((await view(page)).uncovered).toEqual(first.uncovered)
})

test('G6: Spanish at Bigger text 2 puts the time below Pause', async ({ page, game }) => {
  await page.setViewportSize({ width: 460, height: 740 })
  await open(page, game)
  await play(page)
  const before = await measured(page)
  await page.evaluate(() => {
    const key = 'automata:test-game:settings'
    localStorage.setItem(
      key,
      JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), language: 'es', textSize: 2 }),
    )
  })
  await page.reload()
  await reopened(page)
  await play(page)
  const time = page.locator('.slot.top .chip')
  await expect(time).toContainText('Tiempo')
  const pause = (await page.locator('[data-action=pause]').boundingBox())!
  expect((await time.boundingBox())!.y).toBeGreaterThan(pause.y + pause.height)
  expect((await measured(page)).top).toBeGreaterThan(before.top)
})

function temporaryBar(dir: string) {
  changeFile(dir, 'screens/hud.json', (file) => ({
    ...file,
    items: [
      { type: 'bar', temporary: true, shows: 'game.health', of: 100, label: 'Health', where: 'top-left' },
      { type: 'text', label: 'stars', shows: 'game.score', where: 'top-left' },
      { type: 'text', label: 'time', shows: 'game.seconds', where: 'bottom' },
    ],
  }))
}

for (const change of ['a second row appears', 'a second row disappears', 'a bottom chip grows'] as const) {
  test(`G6: while a red bar shows, ${change}`, async ({ page, served }) => {
    const copy = await ownCopy(served.built)
    try {
      const stars = { type: 'text', label: 'stars', shows: 'game.score', where: 'top-right' }
      const removing = change === 'a second row disappears'
      changeFile(copy.dir, 'screens/hud.json', (file) => ({
        ...file,
        items: [
          { type: 'bar', temporary: true, shows: 'game.health', of: 100, label: 'Health', where: 'top-left' },
          stars,
          ...(removing ? [stars] : []),
          { type: 'text', label: 'time', shows: 'game.seconds', where: 'bottom' },
        ],
      }))
      await page.setViewportSize({ width: 820, height: 480 })
      await open(page, copy.url)
      await play(page)
      const before = await measured(page)
      await page.evaluate(() => {
        Object.assign(window, { testHealth: 20 })
      })
      const red = page.locator('.temporary.bad')
      await expect(red).toBeVisible()
      await frames(page, 4)
      const slot = page.locator('.slot.top-right')
      const bottom = page.locator('.slot.bottom .chip')
      if (removing) await slot.evaluate((element) => element.lastElementChild!.remove())
      else if (change === 'a second row appears')
        await slot.evaluate((element) => element.append(element.firstElementChild!.cloneNode(true)))
      // Grow beyond the resting touch controls, which already reserve the bottom 136 px.
      else await bottom.evaluate((element) => (element.style.height = '160px'))
      await frames(page, 5)
      await expect(red).toBeVisible()
      const after = await measured(page)
      const pause = (await page.locator('[data-action=pause]').boundingBox())!
      const last = (await slot.locator('.chip').last().boundingBox())!
      const band = Math.max(pause.y + pause.height, last.y + last.height)
      expect(after.top).toBeGreaterThanOrEqual(band + 8)
      expect(after.top).toBeLessThan(band + 9 + after.scale)
      if (removing) expect(after.top).toBeLessThan(before.top)
      else if (change === 'a second row appears') expect(after.top).toBeGreaterThan(before.top)
      else {
        expect(after.bottom).toBeLessThan(before.bottom)
        await bottom.evaluate((element) => (element.style.height = ''))
        await frames(page, 5)
        expect((await measured(page)).bottom).toBe(before.bottom)
      }
    } finally {
      await copy.close()
    }
  })
}

test('G6: a red temporary bar allows the HUD to be measured on rotation and remount', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  try {
    temporaryBar(copy.dir)
    const upright = { width: 360, height: 640 }
    const sideways = { width: 640, height: 360 }
    await page.setViewportSize(upright)
    await open(page, copy.url)
    await play(page)
    await page.evaluate(() => {
      Object.assign(window, { testHealth: 20 })
    })
    const red = page.locator('.temporary.bad')
    await expect(red).toBeVisible()
    const check = async () => {
      await frames(page, 5)
      await expect(red).toBeVisible()
      await expect(page.locator('.slot.bottom .chip')).toBeVisible()
      await measured(page)
      return (await view(page)).uncovered
    }
    await page.setViewportSize(sideways)
    const wide = await check()
    await page.setViewportSize(upright)
    const tall = await check()
    expect(tall.right).toBe((await view(page)).view.right)

    await send(page, 'pause')
    await screenIs(page, 'pause')
    await page.setViewportSize(sideways)
    await frames(page, 5)
    await send(page, 'resume')
    await screenIs(page, 'play')
    expect(await check()).toEqual(wide)
  } finally {
    await copy.close()
  }
})

test('G6: a temporary bar pushes a neighbour along the row without moving the band', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  try {
    temporaryBar(copy.dir)
    await open(page, copy.url)
    await play(page)
    const first = await view(page)
    const chip = page.locator('.top-left .chip.text')
    const start = (await chip.boundingBox())!
    // Bottom chips take no part in top-slot spacing, so each read is a measurement for the clear view.
    const bottom = page.locator('.slot.bottom .chip')
    await bottom.evaluate((element) => {
      const read = element.getBoundingClientRect.bind(element)
      let reads = 0
      element.getBoundingClientRect = () => {
        element.setAttribute('data-reads', String(++reads))
        return read()
      }
    })
    await page.evaluate(() => {
      Object.assign(window, { testHealth: 60 })
    })
    await expect(page.locator('.temporary')).toBeVisible()
    await frames(page)
    const moved = (await chip.boundingBox())!
    expect(moved.x).toBeGreaterThan(start.x + 30)
    expect(moved.y).toBe(start.y)
    expect((await view(page)).uncovered).toEqual(first.uncovered)
    expect(await bottom.getAttribute('data-reads')).toBeNull()
    await expect(page.locator('.temporary')).toHaveCount(0)
    await frames(page)
    expect(await chip.boundingBox()).toEqual(start)
    expect(await bottom.getAttribute('data-reads')).toBe('1')
    await measured(page)
    const after = await view(page)
    expect(after.uncovered).toEqual(first.uncovered)
    expect(after.searches).toBe(first.searches)
  } finally {
    await copy.close()
  }
})

test('G2, G7: replay above the bar, below the cross and save buttons, with the same hash after resizing', async ({
  page,
  shortGame,
}) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await open(page, shortGame, '?touch')
  await play(page)
  expect((await measured(page)).pads).toBe(2)
  await screenIs(page, 'lose')
  await page.setViewportSize({ width: 1280, height: 720 })
  await send(page, 'watch-replay')
  const bar = page.locator('.replay-bar')
  await expect(bar).toBeVisible()
  await expect(page.locator('.cross')).toBeVisible()
  await expect(page.locator('.film-buttons button').last()).toBeVisible()
  await frames(page, 5)
  const room = await measured(page)
  expect(room.pads).toBe(0)
  expect(room.bottom).toBeLessThan((await bar.boundingBox())!.y)
  expect(room.borders[3]).toBeLessThan(room.scale)
  const band = await page
    .locator('.cross, .film-buttons button')
    .evaluateAll((buttons) => Math.max(...buttons.map((button) => button.getBoundingClientRect().bottom)))
  expect(room.top).toBeGreaterThanOrEqual(band + 8)
  await page.waitForFunction(
    () => (window['__automata'] as unknown as { replay(): { same: boolean | null } }).replay().same === true,
  )
})
