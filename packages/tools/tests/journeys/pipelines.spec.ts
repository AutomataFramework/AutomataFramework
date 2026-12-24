import { expect, test } from '@playwright/test'
import { readFileSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { buildCorpus2D, games2D, sample2D, stageFile } from '../../../../scripts/characterization/pipelines.ts'
import { renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import { serve } from '../../../shell/tests/lib/test-game.ts'

test.use({ launchOptions: renderLaunchOptions() })
let directory: string
let server: Awaited<ReturnType<typeof serve>>
test.beforeAll(async () => {
  directory = await buildCorpus2D()
  server = await serve(directory)
})
test.afterAll(async () => {
  await server?.close()
  if (directory) rmSync(dirname(directory), { recursive: true, force: true })
})

const hint = JSON.parse(readFileSync(stageFile, 'utf8'))
const manifest = JSON.stringify({ ...hint, id: 'pipelines' })

for (const game of games2D) {
  for (const webgl of [false, true]) {
    const backend = webgl ? 'webgl' : 'webgpu'
    test(`${game || 'shell'} ${backend} warms before play and matches all cold frames`, async ({ browser }) => {
      const url = server.url + game
      const cold = await sample2D(browser, url, { webgl, cold: true })
      expect(cold.counts[0]).toBe(0)
      expect(cold.counts.at(-1)).toBeGreaterThan(0)
      const warm = await sample2D(browser, url, { webgl, cold: true, manifest })
      const missing = await sample2D(browser, url, { webgl, manifest: '' })
      for (const sample of [warm, missing]) {
        expect(sample.renderer).toBe(backend)
        expect(sample.entries).toEqual(hint.entries)
        expect(sample.counts[0]).toBeGreaterThan(0)
        expect(new Set(sample.counts).size).toBe(1)
        expect(sample.frames).toEqual(cold.frames)
      }
      report(warm)
      if (webgl) {
        const hidden = await sample2D(browser, url, { webgl, hide: true })
        expect(hidden.parallel).toBe(false)
        expect(hidden.frames).toEqual(cold.frames)
        expect(hidden.counts).toEqual(warm.counts)
        report(hidden)
      }
    })
  }
}

function report(sample: Awaited<ReturnType<typeof sample2D>>) {
  const { loading, renderer, parallel, counts } = sample
  const first = loading.findIndex(({ created }) => created > 0)
  const frames = loading.slice(Math.max(0, first - 1))
  const progress = [...new Set(frames.map(({ percent }) => percent))]
  const longest = Math.max(...frames.slice(1).map(({ time }, index) => time - frames[index]!.time))
  console.log({ renderer, parallel, counts, progress, longest })
  expect(first).toBeGreaterThan(0)
  expect(progress.length).toBeGreaterThanOrEqual(3)
  expect(progress).toEqual(progress.toSorted((left, right) => left - right))
}
