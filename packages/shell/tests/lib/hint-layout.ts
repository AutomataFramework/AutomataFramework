import type { Page } from '@playwright/test'
import { expect } from './fixture.ts'
import { gapBetween } from '../../src/touch-layout/places.ts'

export async function checkBoard(
  page: Page,
  width: number,
  height: number,
  touch: boolean,
  language: string,
  textSize: number,
) {
  const layout = await page.evaluate(() => {
    const shell = document.querySelector('.automata-shell')!
    const boxes = (selector: string) =>
      [...shell.querySelectorAll(selector)].map((part) => part.getBoundingClientRect().toJSON() as DOMRect)
    const { canvas, scale, view } = window['__automata'].view()
    const drawn = [
      [216.5, 226, 53, 54],
      [299, 230, 46, 50],
    ] as const
    return {
      stage: shell.getBoundingClientRect().toJSON() as DOMRect,
      time: boxes('.slot.top .chip')[0]!,
      left: boxes('.slot.top-left .chip'),
      corners: boxes('.slot.top-left .chip, .slot.top-right .chip, [data-part=system-bar]'),
      stick: boxes('.touch .stick')[0],
      pads: boxes('.touch .pad'),
      markers: boxes('.marker'),
      hits: boxes('.marker-hit'),
      buttons: boxes('.action-hints .bar button:not([aria-hidden=true]):not(.more)'),
      holds: boxes('.hop'),
      things: drawn.map(([x, y, drawnWidth, drawnHeight]) => {
        const left = canvas.left + (x - view.left) * scale
        const top = canvas.top + (y - view.top) * scale
        return { left, top, right: left + drawnWidth * scale, bottom: top + drawnHeight * scale }
      }),
    }
  })
  const { stage, time, left, corners, stick, pads, markers, hits, buttons, holds, things } = layout
  expect([stage.width, stage.height]).toEqual([width, height])
  expect(left).toHaveLength(2)
  expect(corners).toHaveLength(3)
  expect(time.left).toBeGreaterThanOrEqual(stage.left)
  expect(time.right).toBeLessThanOrEqual(stage.right)
  for (const corner of corners) expect(gapBetween(time, corner)).toBeGreaterThanOrEqual(8)
  if (height <= 260) expect(left[0]!.top).toBe(left[1]!.top)
  if (touch) {
    expect(pads).toHaveLength(2)
    for (const chip of [...left, time]) for (const pad of pads) expect(gapBetween(chip, pad)).toBeGreaterThanOrEqual(8)
    if (height <= 260) {
      expect(stick!.top - stage.top).toBe(height - 103)
      const stickGap = textSize === 2 ? 15.9 : 30.7
      expect(stick!.top - left[1]!.bottom).toBeCloseTo(stickGap + height - 183, 1)
    }
    if (height === 183 && language === 'en' && textSize === 0) {
      await expect(page.locator('.touch .pad.main')).toBeVisible()
      for (const other of [...hits, ...pads]) expect(gapBetween(buttons[0]!, other)).toBeGreaterThanOrEqual(8)
    }
    expect(hits).toHaveLength(2)
    for (const hit of hits) {
      expect(hit.width).toBeGreaterThanOrEqual(44)
      expect(hit.height).toBeGreaterThanOrEqual(44)
    }
    expect(gapBetween(hits[0]!, hits[1]!)).toBeGreaterThanOrEqual(0)
    const middle = markers.reduce((sum, marker) => sum + (marker.left + marker.right) / 4, 0)
    if (height !== 212) {
      expect(hits[0]!.right).toBeCloseTo(middle, 1)
      expect(hits[1]!.left).toBeCloseTo(middle, 1)
    }
    await page.locator('.marker-hit').nth(1).tap()
    await expect(page.locator('.action-hints .bar .act')).toHaveCount(2)
  } else {
    expect(holds).toHaveLength(1)
    expect(buttons).toHaveLength(2)
    if (height === 183) {
      await expect(page.locator('.leader line')).toHaveCount(1)
      if (textSize === 2) expect(holds[0]!.top).toBeGreaterThan(markers[1]!.bottom)
      else expect(holds[0]!.bottom).toBeLessThan(markers[1]!.top)
    }
    for (const other of [time, ...corners, ...markers, ...things, ...buttons])
      expect(gapBetween(holds[0]!, other), JSON.stringify({ hold: holds[0], other })).toBeGreaterThanOrEqual(8)
  }
}
