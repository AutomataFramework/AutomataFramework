import { createHash } from 'node:crypto'
import { decodePng } from '../../../art/src/lib/png.ts'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildModern } from '../../../../scripts/preview.ts'
import { prepare } from '../../../../scripts/characterization/unify.ts'
import { serve } from '../../../shell/tests/lib/test-game.ts'
import type { Surface } from '../../src/stage/stage.ts'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './upscale-board.ts'

function savePicture(path: string, png: string, presented: string) {
  const bytes = Buffer.from(png, 'base64')
  writeFileSync(path, bytes)
  const { rgba } = decodePng(bytes)
  let minAlpha = 255
  for (let index = 3; index < rgba.length; index += 4) minAlpha = Math.min(minAlpha, rgba[index]!)
  expect(minAlpha, path).toBe(255)
  expect(createHash('sha256').update(rgba).digest('hex'), path).toBe(presented)
  return rgba
}

function difference(pixels: number[], image: Uint8Array, sharp: Uint8Array) {
  expect(pixels.length).toBeGreaterThan(0)
  let total = 0
  let maximum = 0
  for (const pixel of pixels)
    for (let channel = 0; channel < 3; channel++) {
      const index = pixel * 4 + channel
      const delta = Math.abs(image[index]! - sharp[index]!)
      total += delta
      maximum = Math.max(maximum, delta)
    }
  return { mean: total / (pixels.length * 3), maximum }
}

test.use({
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
const fixture = new URL('./upscale-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' reconstructs a reduced view at each tier and forgets resized history', async ({ page }, info) => {
    test.setTimeout(300000)
    const errors = await openRenderPage(page, fixture)
    const result = await run<typeof Checks, 'board'>(page, 'board', api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    const records = result.results.map(({ png, ...row }) => {
      if (row.mode !== 'baseline')
        savePicture(join(directory, [api, row.tier, row.mode].join('-') + '.png'), png, row.presented)
      return row
    })
    writeFileSync(join(directory, api + '-upscale.json'), JSON.stringify(records))
    writeFileSync(join(directory, api + '-shaders.json'), JSON.stringify(result.lines))
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.problems).toEqual([])
    expect(result.released).toEqual({ buffers: 0, textures: 0 })
    for (const row of records) {
      const base = records.find((entry) => entry.tier === row.tier && entry.mode === 'baseline')!
      expect(row.levels).toBeGreaterThan(30)
      if (row.mode === 'baseline' || row.mode === 'off') {
        expect(row.nodes.some((node) => node.startsWith('upscale-'))).toBe(false)
        expect(row.presented).toBe(base.presented)
        expect(row.allocated).toEqual(base.allocated)
      } else {
        expect(row.input).toEqual([480, 270])
        expect(row.nodes).toContain('upscale-' + row.mode)
        expect(row.presented).not.toBe(base.presented)
      }
      if (row.mode === 'temporal') expect(row).toMatchObject({ first: false, second: true, resized: false })
    }
    const shaders: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-6e.snap', 'utf8'))
    expect(result.lines.length).toBeGreaterThan(0)
    expect(result.lines).toEqual(shaders.filter((line) => line.startsWith(api + ' | ')))
  })

test('Station 7 frames the watchman between garden lamps and foliage', async ({ page }, info) => {
  test.setTimeout(420000)
  const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
  mkdirSync(directory, { recursive: true })
  const folder = info.outputPath('modern')
  const { AUTOMATA_CHARACTERIZE, AUTOMATA_UNIFY } = process.env
  try {
    process.env.AUTOMATA_CHARACTERIZE = process.env.AUTOMATA_UNIFY = '1'
    await buildModern(folder)
  } finally {
    for (const [name, value] of Object.entries({ AUTOMATA_CHARACTERIZE, AUTOMATA_UNIFY })) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
  const server = await serve(folder)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.location().url.endsWith('/favicon.ico')) errors.push(message.text())
  })
  await prepare(page, 'webgpu')
  await page.setViewportSize({ width: 1280, height: 720 })
  async function gallery(query: string) {
    await page.goto(server.url + '?station=camera&look=modern' + query)
    await page.waitForFunction(() => !!window.corpus, undefined, { timeout: 120000 })
  }
  async function capture(mode: string, width: number, height: number, sharp = false) {
    const result = await page.evaluate(
      async (size) => {
        const { stage, game, newState, first } = window.corpus
        const scene = stage as typeof stage & Surface
        stage.looks!.setQuality('high')
        stage.fit(size.width, size.height)
        const state = newState(game, { players: 1, seed: 20261222, ...(first && { episode: first }) })
        Object.assign(state.game as object, { box: size.sharp })
        stage.draw(game, state)
        await new Promise(requestAnimationFrame)
        stage.draw(game, state)
        const canvas = document.createElement('canvas')
        canvas.width = stage.canvas.width
        canvas.height = stage.canvas.height
        const context = canvas.getContext('2d')!
        context.drawImage(stage.canvas, 0, 0)
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
        const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)).toHex()
        const { owner } = await scene.readTargets3D()
        const counts = [60001, 2100, 2103, 2104, 2107].map((id) => owner.filter((value) => value === id).length)
        const watchman: number[] = []
        const lamps: number[] = []
        if (size.sharp)
          owner.forEach((id, pixel) => {
            if (id === 60001) watchman.push(pixel)
            if (id === 2104 || id === 2108 || id === 2112 || id === 2116) lamps.push(pixel)
          })
        const nodes = scene
          .trace3D()
          .filter((row) => !row.skipped)
          .map((row) => row.node)
        return {
          width: canvas.width,
          height: canvas.height,
          renderer: scene.rendererName3D(),
          watchman,
          lamps,
          counts,
          nodes,
          presented,
          png: canvas.toDataURL().split(',')[1]!,
        }
      },
      { width, height, sharp },
    )
    const { png, watchman, lamps, ...record } = result
    const rgba = savePicture(join(directory, 'station-' + mode + '.png'), png, record.presented)
    writeFileSync(join(directory, 'station-' + mode + '.json'), JSON.stringify(record))
    expect(errors).toEqual([])
    expect([record.width, record.height]).toEqual([width, height])
    expect(record.renderer).toBe('webgpu')
    expect(record.nodes.includes('depth-of-field')).toBe(!sharp)
    return { ...record, watchman, lamps, rgba }
  }
  async function release() {
    const bytes = await page.evaluate(() => {
      const stage = window.corpus.stage as typeof window.corpus.stage & Surface
      stage.release()
      return stage.views.owner.bytes()
    })
    expect(bytes).toEqual({ buffers: 0, textures: 0 })
  }
  try {
    await gallery('')
    const wide = await capture('f1.4', 1280, 720)
    expect(
      wide.counts.every((count) => count > 0),
      JSON.stringify(wide.counts),
    ).toBe(true)
    const sharp = await capture('sharp', 1280, 720, true)
    expect(sharp.presented).not.toBe(wide.presented)
    const figure = difference(sharp.watchman, wide.rgba, sharp.rgba)
    expect(figure.mean).toBeLessThan(0.5)
    const headAndCollar = sharp.watchman.filter((pixel) => pixel < sharp.width * sharp.height * 0.4)
    expect(difference(headAndCollar, wide.rgba, sharp.rgba).maximum).toBeLessThan(20)
    await capture('phone', 360, 640)
    await capture('landscape', 640, 360)
    await capture('tablet', 768, 1024)
    await capture('tablet-landscape', 1024, 768)
    await release()
    await gallery('&aperture=8')
    const narrow = await capture('f8', 1280, 720)
    expect(narrow.presented).not.toBe(wide.presented)
    const wideBlur = difference(sharp.lamps, wide.rgba, sharp.rgba)
    const narrowBlur = difference(sharp.lamps, narrow.rgba, sharp.rgba)
    expect(wideBlur.mean).toBeGreaterThan(narrowBlur.mean * 2)
    await release()
    await gallery('&upscale=temporal&motion=on&flare=on&aberration=on&aa=edges&deband=strong')
    const lens = await capture('filters', 640, 360)
    expect(lens.nodes).toEqual(
      expect.arrayContaining([
        'upscale-temporal',
        'edge-aa',
        'deband',
        'filter:flare',
        'filter:aberration',
        'motion-blur',
      ]),
    )
    await release()
  } finally {
    await server.close()
  }
})
