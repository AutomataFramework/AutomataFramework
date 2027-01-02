import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { Stage3D, Targets } from '@automataframework/3d'
import type { RenderOwner } from '@automataframework/core/render'
import { encodePng } from '../../../art/src/lib/png.ts'
import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'
import { buildModern } from '../../../../scripts/preview.ts'
import { paceFrames } from '../../camera/pace.ts'
import { chooseGalleryLanguage } from '../../camera/start.ts'

type Browser = typeof globalThis & {
  __automata3D: { stage: Stage3D & { views: { owner: RenderOwner } }; read(): Promise<Targets> }
}

test.use({
  hasTouch: true,
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
test.describe.configure({ timeout: 360000 })

async function sample(page: Page) {
  return page.evaluate(async () => {
    const { stage, read } = (globalThis as Browser)['__automata3D']
    await read()
    const { width: columns, height: rows, owner } = await read()
    const { width, height } = stage.canvas
    const pixels = await stage.readScreen3D()
    const nodes = stage
      .trace3D()
      .filter((row) => !row.skipped)
      .map((row) => row.node)
    let wall = 0,
      count = 0,
      brassCount = 0,
      brassTotal = 0,
      dark = 0,
      binary = ''
    for (const [index, id] of owner.entries()) {
      if (id !== 4 && id !== 2002) continue
      const x = Math.floor((((index % columns) + 0.5) * width) / columns)
      const y = Math.floor(((Math.floor(index / columns) + 0.5) * height) / rows)
      const offset = (y * width + x) * 4
      const red = pixels[offset]!,
        green = pixels[offset + 1]!,
        blue = pixels[offset + 2]!
      if (id === 4) {
        wall += red + green + blue
        count++
      } else {
        brassCount++
        brassTotal += red + green + blue
        if (Math.max(red, green, blue) <= 16) dark++
      }
    }
    for (let end = 0; end < pixels.length; end += 8192)
      binary += String.fromCharCode(...pixels.subarray(end, end + 8192))
    return {
      width,
      height,
      nodes,
      count,
      brass: { count: brassCount, mean: brassTotal / (3 * brassCount), darkFraction: dark / brassCount },
      wall: wall / (3 * count),
      image: btoa(binary),
      renderer: stage.rendererName3D(),
      passes: stage.look().passes,
      mood: stage.look().atmosphere,
      lowered: stage.lowered().map((row) => row.pass),
      programs: stage.views.owner.programs
        .seen()
        .map((row) => row.id)
        .join(' '),
    }
  })
}

async function release(page: Page) {
  const released = await page.evaluate(() => {
    const { stage } = (globalThis as Browser)['__automata3D']
    const { owner } = stage.views
    stage.release()
    return owner.bytes()
  })
  expect(released).toEqual({ buffers: 0, textures: 0 })
  await page.goto('about:blank')
}

for (const backend of ['webgpu', 'webgl2'] as const)
  test(backend + ' Station 3 compares reflections and live baked sky in the hall', async ({ page }, info) => {
    const folder = info.outputPath('modern')
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    await buildModern(folder)
    await paceFrames(page)
    await limitExtensions(page)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    let loads = 0
    await page.route('http://localhost/modern/**', (route) => {
      const path = new URL(route.request().url()).pathname.slice(8)
      if (path === 'reflections/light.bin') loads++
      return route.fulfill({ path: join(folder, path || 'index.html') })
    })
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.setViewportSize({ width: 844, height: 390 })
    const tap = (name: string) => page.getByRole('button', { name, exact: true }).tap({ timeout: 60000 })
    const group = (name: string) =>
      expect(page.getByRole('group', { name, exact: true })).toBeVisible({ timeout: 60000 })
    async function open(query: string) {
      await page.goto('http://localhost/modern/?station=reflections' + query)
      await page.getByRole('button', { name: /to try/ }).tap({ timeout: 120000 })
      await chooseGalleryLanguage(page)
      await tap('Start')
      await group('View: 3 · Reflections')
      await group('Tier: High')
    }
    async function capture(label: string) {
      const { width, height, renderer, image, nodes, count, wall, brass, passes, mood, lowered, programs } =
        await sample(page)
      const pixels = Buffer.from(image, 'base64')
      const presented = createHash('sha256').update(pixels).digest('hex')
      const name = join(directory, backend + '-reflections-' + label)
      const record = { renderer, width, height, presented, nodes, count, wall, brass, mood, lowered }
      writeFileSync(name + '.json', JSON.stringify(record))
      expect(renderer).toBe(backend)
      expect(pixels.length).toBe(width * height * 4)
      writeFileSync(name + '.png', encodePng(width, height, pixels))
      let minAlpha = 255,
        magenta = 0
      for (let i = 0; i < pixels.length; i += 4) {
        minAlpha = Math.min(minAlpha, pixels[i + 3]!)
        if (pixels[i]! > 245 && pixels[i + 1]! < 10 && pixels[i + 2]! > 245) magenta++
      }
      expect({ minAlpha, magenta }).toEqual({ minAlpha: 255, magenta: 0 })
      expect(count).toBeGreaterThan(1000)
      expect(nodes.some((node) => /planar|mirror/.test(node))).toBe(false)
      expect(errors).toEqual([])
      return { pixels, wall, brass, passes, nodes, mood, lowered, programs }
    }
    await open('')
    const day = await capture('day')
    const files = loads
    expect(files).toBe(1)
    await tap('Mood')
    await group('Mood: Dusk')
    const dusk = await capture('dusk')
    await tap('Mood')
    await group('Mood: Night')
    const night = await capture('night')
    await tap('Mood')
    await group('Mood: Day')
    expect(loads).toBe(files)
    await tap('Tier')
    await group('Tier: Ultra')
    const ultra = await capture('ultra')
    expect(ultra.mood).toBe('day')
    await tap('Tier')
    await group('Tier: Low')
    const low = await sample(page)
    await tap('Tier')
    await group('Tier: Medium')
    const medium = await sample(page)
    for (const frame of [low, medium]) expect(frame.nodes).not.toContain('screen-reflections')
    await tap('Tier')
    await group('Tier: High')
    await tap('Style')
    await group('Style: Vintage')
    const { brass } = await capture('vintage-high')
    expect(brass.count).toBeGreaterThan(100)
    expect(brass.mean).toBeGreaterThan(60)
    expect(brass.darkFraction).toBeLessThan(0.05)
    await tap('Style')
    await group('Style: Modern')
    await release(page)
    await open('&compare=off&tier=high&mood=day')
    const off = await capture('off')
    await release(page)
    expect(errors).toEqual([])
    expect([day.mood, dusk.mood, night.mood]).toEqual(['day', 'dusk', 'night'])
    expect(day.wall).toBeGreaterThan(dusk.wall + 1)
    expect(dusk.wall).toBeGreaterThan(night.wall + 1)
    expect(day.wall).toBeGreaterThan(off.wall * 0.75)
    expect(ultra.wall).toBeGreaterThan(off.wall * 0.75)
    expect(day.pixels.length).toBe(off.pixels.length)
    const changed = day.pixels.filter((value, index) => Math.abs(value - off.pixels[index]!) > 3).length
    expect(changed).toBeGreaterThan(day.pixels.length * 0.01)
    for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
      const baseline = {
        reflections: 'off',
        globalLight: 'baked',
        specularAntiAliasing: false,
        specularOcclusion: false,
        lightmapFilter: 'bilinear',
      }
      expect(off.passes[tier]).toMatchObject(baseline)
      expect(day.passes[tier]).toMatchObject(
        tier === 'low'
          ? baseline
          : {
              reflections: tier === 'medium' ? 'probes' : 'screen',
              globalLight: tier === 'medium' ? 'baked' : tier === 'ultra' && backend === 'webgpu' ? 'screen' : 'probes',
              specularAntiAliasing: true,
              specularOcclusion: true,
              lightmapFilter: 'bicubic',
            },
      )
    }
    for (const { nodes } of [day, ultra]) {
      expect(nodes).toContain('screen-reflections')
      expect(nodes).toContain('reflection-blend')
      expect(nodes.some((node) => /planar|mirror/.test(node))).toBe(false)
      if (backend === 'webgpu') expect(nodes).toContain('visibility')
      else expect(nodes).toEqual(expect.arrayContaining(['depth-half', 'depth-quarter', 'depth-eighth']))
    }
    expect(off.nodes).not.toContain('screen-reflections')
    for (const feature of [
      'BAKED_SKY',
      'BICUBIC_LIGHTMAP',
      'GLOBAL_PROBES',
      'LOCAL_PROBES',
      'SPECULAR_AA',
      'BENT_OCCLUSION',
    ])
      expect(day.programs.includes(feature), feature).toBe(true)
    if (backend === 'webgpu' && !ultra.lowered.includes('globalLight')) expect(ultra.nodes).toContain('global-light')
  })
