import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './material-recipes-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  for (const look of ['physical', 'retro', 'painted'] as const) {
    test(api + ' ' + look + ' draws five material recipes on both sides of a wall', async ({ page }, info) => {
      test.setTimeout(180000)
      const errors = await openRenderPage(page, new URL('./material-recipes-board.ts', import.meta.url))
      const board = await page.evaluate(
        ({ backend, preset }) => (globalThis as unknown as { checks: typeof Checks }).checks.board(backend, preset),
        { backend: api, preset: look },
      )
      const { renderer, width, height, front, behind } = board
      const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
      mkdirSync(directory, { recursive: true })
      for (const side of ['front', 'behind'] as const)
        for (const [name, { png, ...sample }] of Object.entries(board[side])) {
          const path = join(directory, [api, look, side, name].join('-'))
          writeFileSync(path + '.png', Buffer.from(png, 'base64'))
          writeFileSync(path + '.json', JSON.stringify({ renderer, width, height, ...sample }))
        }
      expect(errors).toEqual([])
      expect(renderer).toBe(api)
      expect(board.lighting).toBe(look)
      for (const frames of [front, behind]) {
        const visible = frames === front
        expect(frames.off.dropped).toBe(true)
        for (const [name, frame] of Object.entries(frames)) {
          expect(frame.owner, name).toBe(visible ? 31 : 21)
          expect(frame.picked, name).toBe(visible ? '31' : '21')
          expect(frame.ownerEdge, name).toBe(21)
          expect(frame.pickedEdge, name).toBe('21')
          expect(frame.owners, name).toBe(frames.off.owners)
          if (name === 'off') continue
          expect(frame.dropped, name).toBe(false)
          expect(frame.draws, name).toBe(frames.off.draws + 1)
          const occluded = name === 'outline-through-wall' || name === 'x-ray'
          if (name.endsWith('-zero') || visible === occluded) expect(frame.presented, name).toBe(frames.off.presented)
          else expect(frame.presented, name).not.toBe(frames.off.presented)
        }
      }
      expect(front['outline-hull'].centre).toEqual(front.off.centre)
      expect(front['hit-flash'].centre[0]!).toBeGreaterThan(front.off.centre[0]! + 40)
      expect(front['rim-highlight'].centre).toEqual(front.off.centre)
      expect(front['rim-highlight'].edge[1]!).toBeGreaterThan(front.off.edge[1]! + 5)
      expect(behind['outline-through-wall'].centre[0]!).toBeGreaterThan(behind.off.centre[0]! + 40)
      expect(behind['x-ray'].centre[0]!).toBeLessThan(behind.off.centre[0]! - 20)
    })
  }
