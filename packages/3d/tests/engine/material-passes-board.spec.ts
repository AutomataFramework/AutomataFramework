import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './material-passes-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  for (const look of ['modern', 'vintage'] as const) {
    test(api + ' ' + look + ' draws a hull, occluded silhouette and shared flash', async ({ page }, info) => {
      test.setTimeout(180000)
      const errors = await openRenderPage(page, new URL('./material-passes-board.ts', import.meta.url))
      const { renderer, width, height, frames, motion } = await page.evaluate(
        ({ backend, preset }) => (globalThis as unknown as { checks: typeof Checks }).checks.board(backend, preset),
        { backend: api, preset: look },
      )
      const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
      mkdirSync(directory, { recursive: true })
      for (const [name, { png, ...sample }] of Object.entries(frames)) {
        const path = join(directory, [api, look, name].join('-'))
        writeFileSync(path + '.png', Buffer.from(png, 'base64'))
        writeFileSync(path + '.json', JSON.stringify({ renderer, width, height, ...sample }))
      }
      expect(errors).toEqual([])
      expect(renderer).toBe(api)
      const hull = frames['outline-hull'],
        wall = frames['through-wall'],
        flash = frames['instance-flash']
      expect(frames.off.dropped).toBe(true)
      expect(hull.dropped).toBe(false)
      expect(hull.draws).toBe(frames.off.draws + 1)
      expect(wall.draws).toBe(frames['wall-only'].draws + 1)
      expect(flash.draws).toBe(frames.off.draws + 1)
      if (look === 'modern') {
        expect(motion!.samples).toBeGreaterThan(100)
        expect(motion!.moving).toBe(0)
      }
      expect(frames['zero-normal'].presented).toBe(frames.off.presented)
      expect(frames['skinned-hull'].pickedEdge).toBeUndefined()
      expect(frames['skinned-hull'].picked).toBe('1')
      expect(frames['skinned-wall'].picked).toBe('1')
      expect(hull.pickedEdge).toBeUndefined()
      expect(hull.picked).toBe('1')
      expect(wall.picked).toBe(frames['wall-only'].picked)
      expect(hull.centre).toEqual(frames.off.centre)
      expect(hull.edge[2]!).toBeLessThan(frames.off.edge[2]! - 30)
      expect(wall.centre[0]!).toBeGreaterThan(frames['wall-only'].centre[0]! + 40)
      expect(flash.centre[0]!).toBeGreaterThan(frames['instance-zero'].centre[0]! + 100)
      expect(flash.centre[2]!).toBeLessThan(frames['instance-zero'].centre[2]! - 100)
    })
  }
