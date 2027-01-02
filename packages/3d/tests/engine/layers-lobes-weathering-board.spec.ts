import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions } from '../../../core/tests/lib/render-page.ts'
import { lobeNames } from '../../src/materials/material.ts'
import type * as Checks from './layers-lobes-weathering-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' blends layers, weathers surfaces and lights mesh and splat finishes', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, new URL('./layers-lobes-weathering-board.ts', import.meta.url))
    const result = await page.evaluate(
      (backend) => (globalThis as unknown as { checks: typeof Checks }).checks.board(backend),
      api,
    )
    const { width, height, results } = result
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    for (const { name, png, ...frame } of results) {
      const path = join(directory, api + '-materials-' + name)
      writeFileSync(path + '.png', Buffer.from(png, 'base64'))
      writeFileSync(path + '.json', JSON.stringify({ renderer: api, width, height, ...frame }))
    }
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.released).toEqual({ buffers: 0, textures: 0 })
    expect(result.plain).toEqual(expect.arrayContaining([...lobeNames]))
    expect(result.omitted).toEqual(expect.arrayContaining([...lobeNames]))
    const frame = (name: string) => results.find((item) => item.name === name)!
    expect(result.direct).toBe(result.directBase)
    expect(result.direct).not.toBe(frame('bare').presented)
    expect(result.withoutMap).toBe(frame('retro-weather').presented)
    expect(frame('off').presented).toBe(frame('omitted').presented)
    expect(frame('vintage').presented).toBe(frame('vintage-base').presented)
    for (const name of [
      'lobes',
      'roughness',
      'metallic',
      'away',
      'spot',
      ...lobeNames.map((key) => 'without-' + key),
    ]) {
      expect(frame(name).mesh, name + ' mesh').toBeGreaterThan(30)
      expect(frame(name).splat, name + ' splat').toBeGreaterThan(30)
    }
    expect(frame('combined').presented).toBe(frame('repeat').presented)
    const scenes = [
      'vertex',
      'height',
      'slope',
      'retro-weather',
      'layers',
      'map',
      'wear',
      'growth',
      'dirt',
      'combined',
    ].map(frame)
    for (const scene of scenes) expect(scene.mesh + scene.splat, scene.name).toBeGreaterThan(100)
    expect(new Set(scenes.map((item) => item.presented)).size).toBe(scenes.length)
  })
