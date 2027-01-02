import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './decals-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgl2', 'webgpu'] as const)
  for (const lighting of ['physical', 'retro', 'painted'] as const)
    test(api + ' ' + lighting + ' projects, fades and clears runtime decals', async ({ page }, info) => {
      const errors = await openRenderPage(page, new URL('./decals-board.ts', import.meta.url))
      const result = await page.evaluate(
        ({ backend, mode }) => (globalThis as unknown as { checks: typeof Checks }).checks.board(backend, mode),
        { backend: api, mode: lighting },
      )
      const { frames, renderer, width, height } = result
      const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
      mkdirSync(directory, { recursive: true })
      for (const name of ['empty', 'visible'] as const) {
        const path = join(directory, [renderer, lighting, 'decals', name].join('-'))
        const { png, presented } = frames[name]
        writeFileSync(path + '.png', Buffer.from(png, 'base64'))
        writeFileSync(path + '.json', JSON.stringify({ renderer, width, height, presented }))
      }
      expect(errors).toEqual([])
      expect(renderer).toBe(api)
      expect(result.released).toEqual({ buffers: 0, textures: 0 })
      for (const key of ['disabled', 'empty', 'hidden', 'cleared', 'expired'] as const)
        expect(frames[key].presented, key).toBe(frames.off.presented)
      if (api === 'webgl2') {
        expect(result.blocks.length).toBeGreaterThan(0)
        expect(Math.max(...result.blocks)).toBeLessThanOrEqual(16384)
      }
      expect(frames.full.presented).toBe(frames.visible.presented)
      expect(frames.wrapped.presented).toBe(frames.empty.presented)
      if (lighting === 'physical') expect(frames.detached.presented).toBe(frames.empty.presented)
      else expect(frames.detached.red).toBeGreaterThan(200)
      if (lighting === 'retro') {
        expect(result.scaled).toMatchObject({ lines: 50, target: 100 })
        expect(result.scaled?.centre).toBeGreaterThan(200)
        expect(result.scaled?.centre).toBeGreaterThan(result.scaled!.background)
      }
      expect(frames.visible.red).toBeGreaterThan(200)
      // The physical look applies ACES. Vintage rolls off the brightest channel before the screen pass.
      const expected = lighting === 'physical' ? [229, 92] : [236, 24]
      expect(Math.abs(frames.visible.red - expected[0]!)).toBeLessThanOrEqual(1)
      expect(Math.abs(frames.visible.green - expected[1]!)).toBeLessThanOrEqual(1)
      expect(frames.visible.presented).not.toBe(frames.empty.presented)
      expect(frames.repeat.presented).toBe(frames.visible.presented)
      expect(frames.permanent.presented).toBe(frames.visible.presented)
    })
