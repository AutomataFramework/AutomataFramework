import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './particles-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./particles-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' draws one particle batch per burst and honours motion settings', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, fixture)
    const { api: backend, results, problems } = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const row of results)
      writeFileSync(join(directory, [api, row.lighting, row.mode].join('-') + '.png'), Buffer.from(row.png, 'base64'))
    writeFileSync(join(directory, api + '.json'), JSON.stringify(results.map(({ png: _png, ...row }) => row)))
    expect(backend).toBe(api)
    expect(errors).toEqual([])
    expect(problems).toEqual([])
    if (api === 'webgpu') {
      const views = await run<typeof Checks, 'views'>(page, 'views', api)
      expect(views.gpu).toBe(views.cpu)
      expect(views.cloud).not.toBe(views.cpu)
      for (const view of [views.low, views.medium]) {
        expect(view).toEqual({ image: views.cloud, bytes: views.bytes, compute: false })
      }
      expect(views.rebuilt).toBe(views.cloud)
      expect(views.together).not.toBe(views.cloud)
      expect(views.released).toBe(views.baseline)
      expect(errors).toEqual([])
    }
    for (const lighting of ['physical', 'retro', 'painted']) {
      const [empty, boxes, cpu, still, gpu, repeat, frozen, hidden, idle] = results.filter(
        (row) => row.lighting === lighting,
      )
      expect(boxes!.draws).toBe(24)
      expect(cpu!.draws).toBe(1)
      expect(cpu!.presented, lighting).toBe(boxes!.presented)
      expect(cpu!.presented).not.toBe(empty!.presented)
      expect(still!.presented).not.toBe(cpu!.presented)
      expect(still!.presented).not.toBe(empty!.presented)
      expect(gpu!.draws).toBe(1)
      expect(gpu!.presented).toBe(repeat!.presented)
      expect(gpu!.presented).not.toBe(empty!.presented)
      expect(frozen!.presented).not.toBe(gpu!.presented)
      expect(frozen!.presented).not.toBe(empty!.presented)
      expect(hidden!.presented).toBe(empty!.presented)
      expect(idle!.presented).toBe(empty!.presented)
      expect(idle!.passes).toBe(0)
      expect(idle!.buffers).toBe(empty!.buffers)
      if (api === 'webgpu') {
        expect(gpu!.passes).toBe(2)
        expect(gpu!.presented).not.toBe(cpu!.presented)
        expect(gpu!.buffers - idle!.buffers).toBe(128 * 6 * 16)
      } else {
        expect(gpu!.reason).toBe('Compute needs WebGPU.')
        expect(gpu!.presented).toBe(cpu!.presented)
        expect(frozen!.presented).toBe(still!.presented)
      }
    }
  })
}
