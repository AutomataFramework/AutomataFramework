import type * as Lifecycle from './lifecycle.ts'
import type * as Tiers from './tiers.ts'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../../core/tests/lib/render-page.ts'
import type * as Candidates from './candidates.ts'
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test('A-23 candidate pictures agree on WebGPU and WebGL2', async ({ page }) => {
  test.setTimeout(180000)
  const errors = await openRenderPage(page, new URL('./candidates.ts', import.meta.url))
  const webgpu = await run<typeof Candidates, 'effects'>(page, 'effects', 'webgpu')
  const webgl2 = await run<typeof Candidates, 'effects'>(page, 'effects', 'webgl2')
  expect(errors).toEqual([])
  expect(webgpu.api).toBe('webgpu')
  expect(webgl2.api).toBe('webgl2')
  for (const result of [webgpu, webgl2]) {
    test.info().annotations.push({ type: 'GPU', description: result.gpu })
    for (const line of result.trace) {
      expect(line.passes, line.node).toBe(1)
      expect(line.draws, line.node).toBeGreaterThan(0)
    }
  }
  for (const [name, pixels] of Object.entries(webgpu.pictures)) {
    const second = webgl2.pictures[name]!
    expect(second.length).toBe(pixels.length)
    const error = Math.max(...pixels.map((value, i) => Math.abs(value - second[i]!)))
    expect.soft(error, name).toBeLessThanOrEqual(1)
    expect.soft(new Set(pixels.filter((_, i) => i % 4 === 0)).size, name).toBeGreaterThan(1)
  }
})

const { frames } = JSON.parse(readFileSync('tests/characterization/frames.snap', 'utf8')) as {
  frames: Record<string, { passes: string[] }>
}
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' A-23 executes the recorded Modern passes on every tier', async ({ page }) => {
    test.setTimeout(300000)
    const errors = await openRenderPage(page, new URL('./tiers.ts', import.meta.url))
    const { results, options, changed } = await run<typeof Tiers, 'tiers'>(page, 'tiers', api)
    expect(errors.slice(0, 3)).toEqual([])
    expect(changed).toEqual({ lights: true, specularOcclusion: true, waves: true, caustics: true })
    for (const { change, names, widths, format, meter } of options) {
      expect(widths, change).toEqual(Array(3).fill(change === 'disabled' ? 0 : change === 'full' ? 64 : 32))
      expect(names.includes('temporal-aa'), change).toBe(!['withoutAA', 'fast'].includes(change))
      expect(format, change).toBe(change === 'ldr' ? 'rgba8unorm' : 'rgba16float')
      const levels = change === 'noBloom' ? 0 : change === 'oneLevel' ? 1 : change === 'sixLevels' ? 6 : 4
      for (const side of ['down', 'up'])
        expect(
          names.filter((name) => name.startsWith('bloom-' + side)),
          change,
        ).toHaveLength(levels)
      const histogram = api === 'webgpu' && levels > 0 && change !== 'unmetered'
      expect(meter, change).toBe(change === 'reduction' ? 'exposure' : histogram ? 'bloom-up-1' : undefined)
    }
    for (const { tier, library, names, rows, picked, visible, ao } of results) {
      const recorded = frames[api + '/modern/' + tier]!.passes
      const actual = names.map((name) =>
        name.startsWith('shadow-') ? 'render shadow' : name === 'light-clusters' ? 'compute ' + name : 'render ' + name,
      )
      if (api === 'webgpu') {
        expect(actual).toEqual(recorded)
        const cascades = ['low', 'medium', 'high', 'ultra'].indexOf(tier) + 1
        const shadows = Array.from({ length: cascades }, (_, index) => 'shadow-cascade-' + (index + 1))
        if (cascades >= 3) shadows.push('shadow-local-1')
        expect(names.filter((name) => name.startsWith('shadow-'))).toEqual(shadows)
      } else {
        // GL recorded shader pairs for the two casters, two forward draws and one presentation triangle.
        expect(recorded).toEqual(frames['webgl2/modern/low']!.passes)
        expect(recorded.map((line) => line.slice(0, 6))).toEqual(['c7acf5', 'd0b7b2', '7eac49', 'e6a7b0', 'b39a2a'])
        expect(names).toEqual(['shadow-cascade-1', 'forward', 'present'])
      }
      expect(picked, tier).toBe(true)
      expect(visible, tier).toBe(true)
      expect(ao).toBe(api === 'webgl2' ? 0 : tier === 'ultra' ? 64 : tier === 'high' ? 32 : 0)
      if (library) expect(rows).toEqual(results.find((item) => item.tier === tier && !item.library)!.rows)
    }
  })

import type * as Scene from './scene.ts'
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' A-23 exact grids, shared attachments, pane, validation and trace', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./scene.ts', import.meta.url))
    const result = await run<typeof Scene, 'scene'>(page, 'scene', api)
    expect(errors).toEqual([])
    expect(result.missingAttachments).toContain('colour or depth')
    expect(result.attachments).toBe(0)
    expect(result.shadowDepth).toHaveLength(2)
    for (const depth of result.shadowDepth) expect(depth).toBeCloseTo(0.4, 6)
    expect(result.history).toEqual([51, 102, 51])
    expect(result.count).toBe(2701)
    expect(result.builds).toBe(1)
    expect(result.updates).toBe(2)
    const lifecycle = ['resize 2x1', 'shutdown', 'solid destroyed']
    if (api === 'webgl2') lifecycle.push('particles destroyed')
    expect(result.lifecycle).toEqual(lifecycle)
    expect(result.colour).toEqual([255, 0, 0, 255, 0, 0, 255, 255])
    expect(result.pixels).toEqual([255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255])
    expect(result.ids).toEqual([513, 513])
    expect(result.depth[0]).toBeCloseTo(0.4, 6)
    expect(result.depth[1]).toBeCloseTo(0.2, 6)
    expect(result.forbidden).toContain('owner')
    expect(result.badInput).toMatchObject({ skipped: true, reason: 'Missing input "unknown".', passes: 0 })
    expect(result.badHistory).toContain('history')
    expect(result.skipped).toBe(true)
    if (api === 'webgl2') {
      expect(result.required).toContain('particles')
      expect(result.trace[0]).toMatchObject({ node: 'particles', skipped: true, passes: 0, draws: 0, triangles: 0 })
    }
    for (const line of result.trace.slice(-2)) {
      expect(line).toMatchObject({ skipped: false, passes: 1, draws: 1, triangles: 1 })
      expect(line.cpuMilliseconds).toBe(1)
      if (result.timing) expect(line.gpuMilliseconds).toBeGreaterThanOrEqual(0)
      else expect(line.gpuMilliseconds).toBeUndefined()
    }
  })

test('A-24d Modern discards temporal history when a run ends', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('./tiers.ts', import.meta.url))
  const result = await run<typeof Tiers, 'restart'>(page, 'restart', 'webgpu')
  expect(errors).toEqual([])
  expect(result.colours).toBeGreaterThan(2)
  expect(result.changed).toBe(0)
})

test('module3D keeps custom nodes across view rebuilds and shuts them down between runs', async ({ page }) => {
  const errors = await openRenderPage(page, new URL('./lifecycle.ts', import.meta.url))
  const calls = await run<typeof Lifecycle, 'lifecycle'>(page, 'lifecycle', 'webgpu')
  expect(errors).toEqual([])
  const [retro, physical] = await run<typeof Lifecycle, 'mixes'>(page, 'mixes', 'webgpu')
  expect(errors).toEqual([])
  for (const mix of [retro!, physical!]) {
    expect(mix.grid).toEqual([160, 90])
    expect(mix.scaled).toEqual([240, 135])
    expect(mix.drawn).toBe(true)
    expect(mix.trace.some((row) => row.passes > 0)).toBe(true)
  }
  expect(retro!.trace.filter((row) => !row.skipped).map((row) => row.node)).toEqual([
    'shadow',
    'forward',
    'ambient-occlusion',
    'finish',
    'screen',
  ])
  const unread = retro!.trace.flatMap((row) => row.unread ?? [])
  expect(unread).not.toContain('ambientOcclusion')
  expect(unread).toContain('specularOcclusion')
  const reason = 'Needs the sun term, which the retro forward pass alone holds.'
  expect(retro!.trace.find((row) => row.node === 'contact-shadows')).toMatchObject({ skipped: true, reason })
  expect(retro!.lowered).toContainEqual(expect.objectContaining({ pass: 'contact-shadows', reason }))
  expect(physical!.trace.flatMap((row) => row.unread ?? [])).not.toContain('edges')
  for (const { trace } of [retro!, physical!]) {
    const finish = trace.findIndex((row) => row.node === 'finish')
    expect(trace[finish]).toMatchObject({ skipped: false, passes: 1 })
    expect(trace[finish + 1]).toMatchObject({
      node: 'late-cards',
      skipped: true,
      reason: 'no late draw',
      passes: 0,
      draws: 0,
      triangles: 0,
    })
  }
  expect(retro!.lighting).toBe('physical')
  expect(retro!.settings).toEqual(['lighting'])
  expect(retro!.fallback).toEqual([
    { pass: 'lighting', from: 'physical', to: 'retro', reason: expect.stringContaining('createLook(modern)') },
  ])
  expect(calls).toEqual([
    ...Array.from({ length: 5 }, () => ['build', 'reads 1']).flat(),
    'shutdown',
    'reads 1',
    'destroy',
  ])
})

import type * as Editor from './editor.ts'
for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' A-25 keeps overlays out of captures and each pane has its own history', async ({ page }) => {
    const errors = await openRenderPage(page, new URL('./editor.ts', import.meta.url))
    const result = await run<typeof Editor, 'overlay'>(page, 'overlay', api)
    expect(errors).toEqual([])
    expect(result.api).toBe(api)
    expect(result.perspective).toEqual(['1', '2', '3'])
    expect(result.orthographic).toEqual(['1', '2', '3'])
    expect(result.mesh?.distance).toBeCloseTo(3.5, 3)
    expect(result.excluded).toBe('out')
    expect(result.original).toEqual(result.clean)
    expect(result.nodes.slice(-2)).toEqual(['filter:glass', 'editor-overlay'])
    expect(result.mark).toEqual([255, 255, 255, 255])
    expect(result.views).toEqual([0, 0, 0, 0])
    expect(result.samePlan).toBe(true)
    expect(result.planView[1]).toBeGreaterThan(60)
    expect(result.sideView[2]).toBeGreaterThan(60)
    expect(result.front[2]).toBeGreaterThan(60)
    expect(result.below[1]).toBe(0)
    expect(result.shifted).toBe(2)
    expect(result.restored).toBe(1)
    expect(result.unchanged).toBe(true)
    for (const [index, colour] of result.first.entries()) {
      expect(colour[index]).toBeGreaterThan(60)
      const after = result.history[index]!
      expect(Math.abs(after[index]! - colour[index]! / 2)).toBeLessThanOrEqual(1)
      for (const other of [0, 1, 2]) if (other !== index) expect(after[other]).toBe(0)
    }
  })
