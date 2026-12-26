import { type Browser, chromium } from '@playwright/test'
import { rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { coreKinds, firstUid, type PipelineManifest, writeContent } from '../../packages/core/src/index.ts'
import { buildTestGame, serve } from '../../packages/shell/tests/lib/test-game.ts'
import { chromium3DLaunchOptions } from '../../tests/lib/chromium-3d.ts'
import { limitExtensions } from '../../tests/lib/three-extensions.ts'
import { buildStarter } from '../preview.ts'
import './driver.ts'

export async function buildCorpus2D() {
  const previous = process.env.AUTOMATA_CHARACTERIZE
  process.env.AUTOMATA_CHARACTERIZE = '1'
  try {
    const directory = await buildTestGame()
    await buildStarter(join(directory, 'starter'))
    return directory
  } finally {
    if (previous === undefined) delete process.env.AUTOMATA_CHARACTERIZE
    else process.env.AUTOMATA_CHARACTERIZE = previous
  }
}

type Sample = { time: number; percent: number; created: number }
declare global {
  interface Window {
    loadingFrames: Sample[]
    created: number
  }
}

export function count(webgl: boolean) {
  const page = window
  page.created = 0
  window.loadingFrames = []
  if (webgl) Object.defineProperty(navigator, 'gpu', { value: undefined })
  function watch(prototype: object, name: string) {
    const original = Reflect.get(prototype, name)
    Reflect.set(prototype, name, function (this: object, ...args: unknown[]) {
      page.created++
      return Reflect.apply(original, this, args)
    })
  }
  if (navigator.gpu) {
    watch(GPUDevice.prototype, 'createRenderPipeline')
    watch(GPUDevice.prototype, 'createRenderPipelineAsync')
    watch(GPUDevice.prototype, 'createComputePipeline')
    watch(GPUDevice.prototype, 'createComputePipelineAsync')
  } else watch(WebGL2RenderingContext.prototype, 'linkProgram')
  function frame(time: number) {
    const bar = document.querySelector('.automata-loading [role=progressbar]')
    if (bar)
      page.loadingFrames.push({ time, percent: Number(bar.getAttribute('aria-valuenow')), created: window.created })
    if (!window.corpus) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

export async function draw() {
  const { game, stage, first, newState, step } = window.corpus
  let state = newState(game, { players: 1, seed: 20261222, ...(first && { episode: first }) })
  const canvas = document.createElement('canvas')
  canvas.width = stage.canvas.width
  canvas.height = stage.canvas.height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  const frames: Promise<string>[] = []
  const counts = [window.created]
  for (let tick = 0; tick <= 12; tick++) {
    // oxlint-disable-next-line no-await-in-loop -- the renderer closes the previous draw at a frame boundary
    await new Promise(requestAnimationFrame)
    if (tick)
      state = step(game, state, [
        { down: state.tick === 2 ? ['jump'] : [], sticks: { move: state.tick < 8 ? [0.6, 0.8] : [0, 0] } },
      ])
    stage.draw(game, state)
    counts.push(window.created)
    context.drawImage(stage.canvas, 0, 0)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    frames.push(crypto.subtle.digest('SHA-256', pixels).then((hash) => new Uint8Array(hash).toHex()))
  }
  const extensions = stage.rendererName() === 'webgl' ? stage.canvas.getContext('webgl2')!.getSupportedExtensions() : []
  return {
    renderer: stage.rendererName(),
    entries: stage.pipelines!(),
    counts,
    frames: await Promise.all(frames),
    parallel: extensions?.includes('KHR_parallel_shader_compile'),
    loading: window.loadingFrames,
  }
}

export async function sample2D(
  browser: Browser,
  url: string,
  options: {
    webgl: boolean
    cold?: boolean
    hide?: boolean
    manifest?: string
  },
) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  try {
    await limitExtensions(page, options.hide ? ['KHR_parallel_shader_compile'] : [])
    await page.addInitScript(count, options.webgl)
    if (options.manifest !== undefined) {
      await page.route('**/automata.json', async (route) => {
        const response = await route.fetch()
        const list = await response.json()
        list.content.push({ kind: 'pipelines', id: 'pipelines', path: 'config/pipelines.json' })
        await route.fulfill({ json: list })
      })
      await page.route('**/config/pipelines.json', (route) =>
        options.manifest ? route.fulfill({ body: options.manifest }) : route.fulfill({ status: 404 }),
      )
    }
    // A fast local disk can finish inside the shell's 300 ms delay for showing the loading bar.
    await page.route('**/config/controls.json', async (route) => {
      await page.locator('.automata-loading [role=progressbar]').waitFor()
      await route.continue()
    })
    await page.goto(url + (options.cold ? '?cold' : ''))
    await page.waitForFunction(() => !!window.corpus)
    await page.evaluate(() => new Promise(requestAnimationFrame))
    return await page.evaluate(draw)
  } finally {
    await page.close()
  }
}

export const games2D = ['starter/', ''] as const
export const stageFile = 'packages/core/src/render/quads/pipelines.json'
export async function recordPipelines(directory: string) {
  const browser = await chromium.launch(chromium3DLaunchOptions())
  const server = await serve(directory)
  try {
    const entries = new Map<string, PipelineManifest['entries'][number]>()
    for (const game of games2D) {
      // oxlint-disable-next-line no-await-in-loop -- the order of first use determines the order in the file
      const sample = await sample2D(browser, server.url + game, { webgl: false, cold: true })
      if (sample.counts[0] || !sample.entries.length)
        throw Error('Expected a cold 2D stage with draws in ' + game + JSON.stringify(sample.counts))
      for (const entry of sample.entries) entries.set(entry.id, entry)
    }
    const file = {
      format: 1,
      id: 'stage-2d',
      uid: firstUid('pipelines', 'stage-2d'),
      kind: 'pipelines',
      entries: [...entries.values()],
    }
    writeFileSync(stageFile, writeContent(coreKinds.pipelines, file))
  } finally {
    await browser.close()
    await server.close()
  }
}

if (import.meta.main) {
  const directory = await buildCorpus2D()
  try {
    await recordPipelines(directory)
  } finally {
    rmSync(dirname(directory), { recursive: true, force: true })
  }
}
