import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './lens-filters-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./lens-filters-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(
    api + ' lens filters preserve neutral frames and change all three lights when enabled',
    async ({ page }, info) => {
      test.setTimeout(240000)
      const errors = await openRenderPage(page, fixture)
      const result = await run<typeof Checks, 'board'>(page, 'board', api)
      const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
      mkdirSync(directory, { recursive: true })
      const records = result.results.map(({ png, lighting, mode, presented }) => {
        writeFileSync(join(directory, [api, lighting, mode].join('-') + '.png'), Buffer.from(png, 'base64'))
        return { lighting, mode, presented, width: result.width, height: result.height }
      })
      writeFileSync(join(directory, api + '-lens.json'), JSON.stringify(records))
      expect(errors).toEqual([])
      expect(result.api).toBe(api)
      expect(result.problems).toEqual([])
      expect(result.released).toEqual({ buffers: 0, textures: 0 })
      for (const lighting of ['physical', 'retro', 'painted']) {
        const rows = result.results.filter((row) => row.lighting === lighting)
        expect(rows).toHaveLength(11)
        const frame = (mode: string) => rows.find((row) => row.mode === mode)!
        const baseline = frame('off').presented
        for (const mode of ['aberration-zero', 'aberration-safe', 'flare-zero', 'deband-off', 'aa-off'])
          expect(frame(mode).presented, lighting + ' ' + mode).toBe(baseline)
        for (const mode of ['aberration', 'flare', 'deband-light', 'deband-strong', 'aa-edges'])
          expect(frame(mode).presented, lighting + ' ' + mode).not.toBe(baseline)
        expect(frame('deband-light').presented).not.toBe(frame('deband-strong').presented)
        expect(frame('aa-edges').nodes).toContain('edge-aa')
        expect(frame('aa-off').nodes).not.toContain('edge-aa')
      }
    },
  )
