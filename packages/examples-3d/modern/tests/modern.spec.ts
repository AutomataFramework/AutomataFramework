import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import { buildModern } from '../../../../scripts/preview.ts'
import { paceFrames } from '../../camera/pace.ts'
import { renderGraph, type ModernTier } from '../../../3d/src/modern/frame/graph.ts'
import type { Targets } from '@automataframework/3d'
import type { ModernControls } from '@automataframework/3d/modern'
type Browser = typeof globalThis & {
  forward: string[]
  passes: string[]
  button: number
  __automata: {
    state(): { tick: number; game: { progress: number; yaw: number; splat: boolean } }
    screen(): string
    graphics(): { level: number }
  }
  __automata3D: {
    tier(): string
    path: { phase: number; quality?: number }
    stage: import('@automataframework/3d').Stage3D
    film: { lessMotion: boolean; time?: number }
    points: { power: { physical: number } }[]
    look: ModernControls
    read(): Promise<Targets>
    renderer(): string
  }
}
// Cover browser context setup too. A timeout set inside the gallery starts after setup.
test.describe.configure({ timeout: 360000 })
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: chromium3DLaunchOptions(),
})
async function routeGallery(page: Page, folder: string, backend: string) {
  await limitExtensions(page)
  await page.route('http://localhost/modern/**', (route) =>
    route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(8) || 'index.html') }),
  )
  if (backend === 'webgl2')
    await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
}
async function lantern(page: Page) {
  return page.evaluate(async () => {
    const { read, points } = (globalThis as Browser)['__automata3D']
    const lit = await read()
    const point = points[0]!,
      lumens = point.power.physical
    point.power.physical = 0
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    const unlit = await read()
    point.power.physical = lumens
    let warm = 0
    for (const [i, id] of lit.owner.entries()) {
      if ((id !== 1 && id !== 5) || id !== unlit.owner[i]) continue
      const delta = (channel: number) => lit.colour[i * 4 + channel]! - unlit.colour[i * 4 + channel]!
      if (delta(0) > 8 && delta(0) > delta(2)) warm++
    }
    return warm
  })
}
async function terrace(page: Page) {
  const patches = await page.evaluate(async () => {
    const { read } = (globalThis as Browser)['__automata3D']
    const { owner, colour, width, height } = await read()
    const canvas = document.querySelector('canvas')!.getBoundingClientRect()
    const head = owner.indexOf(60001)
    const headY = canvas.top + (Math.floor(head / width) * canvas.height) / height
    const tier = Array.from(document.querySelectorAll('[role="group"]')).find((group) =>
      group.textContent?.includes('Tier'),
    )
    if (!tier || head < 0 || headY <= tier.getBoundingClientRect().bottom)
      throw Error('Pool figure obscured by the tier label')
    let shadow = 0,
      light = 0
    for (const [i, id] of owner.entries()) {
      if (id !== 3 || i % width < width * 0.5 || i < width * height * 0.5) continue
      const red = colour[i * 4]!
      if (red < 100) shadow++
      if (red > 135) light++
    }
    return { shadow, light }
  })
  expect(patches.shadow).toBeGreaterThan(20)
  expect(patches.light).toBeGreaterThan(100)
}
async function bayColours(page: Page) {
  return page.evaluate(async () => {
    // The first simulation tick sets the tier before the first frame reaches the targets.
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    const { owner, colour } = await (globalThis as Browser)['__automata3D'].read()
    // Terrace back wall and the skinned figure, excluding foreground samples.
    return [8, 60001].map((id) => {
      const sums = [0, 0, 0]
      let count = 0
      for (const [i, value] of owner.entries())
        if (value === id) {
          count++
          for (let channel = 0; channel < 3; channel++) sums[channel] = sums[channel]! + colour[4 * i + channel]!
        }
      if (count < 100) throw Error('Missing Bay owner ' + id)
      return sums.map((sum) => sum / count)
    })
  })
}
for (const backend of ['webgl2', 'webgpu'])
  test(`Modern gallery ${backend}`, async ({ page, browser }, info) => {
    page.setDefaultTimeout(60000)
    const folder = info.outputPath('modern')
    await buildModern(folder)
    const errors: string[] = []
    page.on('pageerror', (error) => {
      errors.push(error.message)
    })
    page.on('console', (message) => {
      if (message.type() === 'error' || /validation error|invalid shader/i.test(message.text()))
        errors.push(message.text())
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await paceFrames(page)
    await routeGallery(page, folder, backend)
    await page.addInitScript(() => {
      const host = globalThis as Browser
      host.forward = []
      host.passes = []
      const encoder = (host as Browser & { GPUCommandEncoder?: { prototype: GPUCommandEncoder } }).GPUCommandEncoder
        ?.prototype
      if (encoder) {
        const compute = encoder.beginComputePass
        encoder.beginComputePass = function (descriptor) {
          host.passes.push('compute')
          return compute.call(this, descriptor)
        }
        const begin = encoder.beginRenderPass
        encoder.beginRenderPass = function (descriptor) {
          const colours = Array.from(descriptor.colorAttachments)
          host.passes.push('render')
          const depth = descriptor.depthStencilAttachment
          const load = depth?.depthLoadOp ?? 'clear'
          if (colours.some((entry) => entry?.loadOp !== load || entry.storeOp !== 'store'))
            throw Error('Unexpected colour load/store')
          if (depth) {
            if (depth.depthStoreOp !== 'store') throw Error('Expected stored depth for readback')
            host.forward.push(load + ' ' + colours.length)
          }
          return begin.call(this, descriptor)
        }
      }
      host.button = -1
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [
          {
            index: 0,
            connected: true,
            mapping: 'standard',
            axes: [0, 0, 0, 0],
            buttons: Array.from({ length: 16 }, (_, i) => ({
              pressed: host.button === i,
              value: Number(host.button === i),
            })),
          },
        ],
      })
    })
    if (info.project.name === 'computer') await page.setViewportSize({ width: 640, height: 360 })
    await page.goto('http://localhost/modern/')
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].renderer())).toBe(backend)
    const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
    await button(/^(Tap|Click) to try$/).tap()
    await button('Settings').tap()
    const more = button('Graphics: More')
    await more.tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].graphics().level === 1)
    if (backend === 'webgpu') {
      await more.tap()
      await page.waitForFunction(() => (globalThis as Browser)['__automata'].graphics().level === 2)
    } else await expect(more).toBeDisabled()
    await button(/Back/).tap()
    await button('Start').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].screen() === 'play')
    await expect(page.locator('.automata-controls-banner')).toBeVisible()
    await expect(button('Mute')).toBeVisible()
    await expect(button('Full screen')).toBeVisible()
    await expect(button('Walk')).toBeVisible()
    const tierName = () => page.evaluate(() => (globalThis as Browser)['__automata3D'].tier())
    await expect.poll(tierName).toBe(backend === 'webgpu' ? 'medium' : 'low')
    async function sample() {
      return page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        const { look, read } = (globalThis as Browser)['__automata3D']
        const { owner, colour, width, height } = await read()
        let sum = 0,
          count = 0
        for (const [i, id] of owner.entries())
          if (id === 60001) {
            count++
            sum += colour[i * 4]! + colour[i * 4 + 1]! + colour[i * 4 + 2]!
          }
        return {
          count,
          mean: sum / count,
          wall: owner.filter((id) => id > 0 && id < 1000).length,
          reference: owner.filter((id) => id === 1004).length,
          width,
          height,
          format: look.targets().colour,
          bytes: look.bytes(),
        }
      })
    }
    if (info.project.name !== 'tablet') {
      const chips = page.locator('.words-chip')
      await expect(chips).toHaveCount(3)
      await expect(chips).toHaveText([/View:\s*Bay/, /Mood:\s*Day/, /Tier:\s*(Low|Medium)/], {
        useInnerText: true,
      })
      await Promise.all(
        ['Walk', 'Splat', 'Mood', 'Style', 'Tier'].map(async (action) => {
          const box = (await button(action).boundingBox())!
          const covered = await chips.evaluateAll(
            (items, rect) =>
              items.some((item) => {
                const { left, right, top, bottom } = item.getBoundingClientRect()
                return left < rect.x + rect.width && right > rect.x && top < rect.y + rect.height && bottom > rect.y
              }),
            box,
          )
          expect(covered, action + ' overlaps the gallery HUD').toBe(false)
        }),
      )
    }
    // The play layout can resize and clear the targets after the first draw.
    const initialTime = await page.evaluate(() => (globalThis as Browser)['__automata3D'].film.time)
    await page.waitForFunction(
      (time) => ((globalThis as Browser)['__automata3D'].film.time ?? 0) > (time ?? 0),
      initialTime,
    )
    const first = await sample()
    const highlights = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const { owner, colour } = await (globalThis as Browser)['__automata3D'].read()
      const green = []
      for (const [i, id] of owner.entries()) if (id === 1010) green.push(colour[4 * i + 1]!)
      if (!green.length) throw Error('Missing metallic sphere in the rendered Bay')
      return green.toSorted((a, b) => a - b)[Math.floor(green.length * 0.85)]!
    })
    expect(highlights).toBeGreaterThan(135)
    const medium = backend === 'webgpu' && info.project.name === 'computer' ? await bayColours(page) : undefined
    async function passes(tier: ModernTier) {
      const attachments = await page.evaluate(async () => {
        const host = globalThis as Browser
        await new Promise(requestAnimationFrame)
        host.forward.length = host.passes.length = 0
        await new Promise(requestAnimationFrame)
        return {
          forward: host.forward,
          passes: host.passes,
          trace: host['__automata3D'].stage.trace3D().map((step) => ({ node: step.node, passes: step.passes })),
        }
      })
      const graph = renderGraph(tier, { fade: false, photo: false })
      const shadows = Array.from({ length: graph.cascades }, (_, index) => 'shadow-cascade-' + (index + 1))
      const local = tier === 'high' ? ['shadow-local-1'] : []
      expect(attachments.trace.map(({ node }) => node).toSorted()).toEqual(
        [...shadows, ...local, ...graph.full, ...graph.smaller, ...graph.compute].toSorted(),
      )
      // Only the first tile clears the shadow atlas. Each point lamp draws six faces.
      const tiles = shadows.length + local.length * 6
      expect(attachments.forward).toEqual([
        'clear 0',
        ...Array<string>(tiles - 1).fill('load 0'),
        'clear ' + graph.formats.length,
        'load 1',
      ])
      expect(attachments.passes.filter((pass) => pass === 'compute')).toHaveLength(
        tier === 'high' ? 3 : graph.compute.length,
      )
      // Presentation copies the graph's final target to the canvas once.
      expect(attachments.passes).toHaveLength(1 + attachments.trace.reduce((total, step) => total + step.passes, 0))
    }
    if (backend === 'webgpu') await passes('medium')

    if (info.project.name === 'computer') {
      const samples = await page.evaluate(async () => {
        const { colour, owner, width, height } = await (globalThis as Browser)['__automata3D'].read()
        const canvas = document.querySelector('canvas')!.getBoundingClientRect()
        const buttons = Array.from(document.querySelectorAll('button'), (element) => element.getBoundingClientRect())
        const visible = new Set<number>()
        for (const [i, id] of owner.entries()) {
          if (id < 1000 || id >= 1020) continue
          visible.add(id)
          const x = canvas.left + (((i % width) + 0.5) * canvas.width) / width
          const y = canvas.top + ((Math.floor(i / width) + 0.5) * canvas.height) / height
          if (buttons.some((rect) => x > rect.left && x < rect.right && y > rect.top && y < rect.bottom))
            throw Error('Touch control covers sample ' + id)
        }
        if (visible.size !== 20) throw Error('Missing calibration samples')
        let left = width,
          right = 0,
          top = height,
          bottom = 0
        for (const [i, id] of owner.entries())
          if (id === 1004) {
            left = Math.min(left, i % width)
            right = Math.max(right, i % width)
            top = Math.min(top, Math.floor(i / width))
            bottom = Math.max(bottom, Math.floor(i / width))
          }
        return [0.2, 0.35, 0.5, 0.65, 0.8].map((t) => {
          const pixel = Math.round((top + bottom) / 2) * width + Math.round(left + (right - left) * t)
          if (owner[pixel] !== 1004) throw Error('Reference sphere hidden')
          return Array.from(colour.subarray(4 * pixel, 4 * pixel + 3))
        })
      })
      // Centreline through the 18% grey reference sphere, including its studio highlight.
      for (const [i, expected] of [145, 151, 122, 97, 69].entries())
        for (const value of samples[i]!) expect(Math.abs(value - expected)).toBeLessThanOrEqual(2)
    }
    expect(first.format).toBe(backend === 'webgpu' ? 'rgba16float' : 'rgba8unorm')
    expect(Math.min(first.count, first.wall, first.reference)).toBeGreaterThan(20)
    await button('Walk').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.progress === 1)
    const dark = await sample()

    expect(dark.mean).toBeLessThan(first.mean)
    if (info.project.name === 'computer') {
      expect(await lantern(page)).toBeGreaterThan(50)
      await button('Walk').tap()
      await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.progress === 0)
      await terrace(page)
    }
    if (info.project.name === 'computer') {
      expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.shakesItself!())).toBe(true)
      const terraceSample = async () =>
        page.evaluate(async () => {
          await new Promise(requestAnimationFrame)
          const { colour, owner, width, height } = await (globalThis as Browser)['__automata3D'].read()
          let turquoise = 0,
            sum = 0
          for (let y = Math.floor(height * 0.55); y < height; y++)
            for (let x = 0; x < width * 0.42; x++) {
              const offset = 4 * (y * width + x)
              if (colour[offset + 1]! > colour[offset]! + 25) turquoise++
              sum += colour[offset]! + colour[offset + 1]! + colour[offset + 2]!
            }
          const head = Math.floor(owner.indexOf(60001) / width)
          const span = Math.floor(owner.lastIndexOf(60001) / width) - head
          function luminance(id: number, x: number, y: number) {
            let total = 0,
              samples = 0
            for (const [i, value] of owner.entries()) {
              if (
                value !== id ||
                Math.abs((i % width) - x) > span * 0.04 ||
                Math.abs(Math.floor(i / width) - y) > span * 0.04
              )
                continue
              total += 0.2126 * colour[i * 4]! + 0.7152 * colour[i * 4 + 1]! + 0.0722 * colour[i * 4 + 2]!
              samples++
            }
            if (samples < 10) throw Error('Missing terrace patch for owner ' + id)
            return total / samples
          }
          const chest = luminance(60001, width / 2, head + span * 0.28)
          const floor = luminance(3, width * 0.7, height * 0.78)
          return { turquoise, sum, chest, floor, bytes: (globalThis as Browser)['__automata3D'].look.bytes() }
        })
      const day = await terraceSample()
      expect(day.turquoise).toBeGreaterThan(100)
      async function changeMood(mood: string) {
        await button('Mood').tap()
        await expect
          .poll(() => page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.look3D().atmosphere))
          .toBe(mood)
      }
      await changeMood('dusk')
      expect((await terraceSample()).sum).not.toBe(day.sum)
      await changeMood('night')
      // WebGPU blends the previous mood into the next frames. Wait for both static
      // patches to stop changing before comparing them, independently of the limits below.
      let night = await terraceSample()
      if (backend === 'webgpu')
        await expect
          .poll(
            async () => {
              const previous = night
              night = await terraceSample()
              return night.chest === previous.chest && night.floor === previous.floor
            },
            { timeout: 60000 },
          )
          .toBe(true)
      expect(night.sum).toBeLessThan(day.sum)
      expect(night.chest).toBeLessThan(day.chest / 4)
      expect(night.chest).toBeLessThan(3 * night.floor)
      expect(night.chest).toBeGreaterThan(0.2 * night.floor)
      await changeMood('rain')
      await changeMood('fog')
      await changeMood('day')
      expect((await terraceSample()).bytes).toBe(day.bytes)
    }
    await button('Splat').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.splat)
    expect((await sample()).count).toBeGreaterThan(50)
    // The game samples tier changes on update. A shader compile can hold up that tick.
    await page.keyboard.down('t')
    const pressed = await page.evaluate(() => (globalThis as Browser)['__automata'].state().tick)
    await page.waitForFunction((tick) => (globalThis as Browser)['__automata'].state().tick > tick, pressed)
    await page.keyboard.up('t')
    if (backend === 'webgpu') await expect.poll(tierName, { timeout: 60000 }).toBe('high')
    expect((await sample()).count).toBeGreaterThan(50)
    if (info.project.name === 'computer' && backend === 'webgpu') {
      await passes('high')
      await terrace(page)
    }
    const canvas = page.locator('canvas').first()
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw !== 0)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.press('c')
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.yaw === 0)
    const pad = (index: number) =>
      page.evaluate(async (value) => {
        ;(globalThis as Browser).button = value
        await new Promise(requestAnimationFrame)
      }, index)
    await pad(2)
    await expect.poll(tierName, { timeout: 60000 }).toBe('low')
    await pad(-1)
    if (info.project.name === 'computer') {
      if (backend === 'webgpu') await passes('low')
      // Read back the new Low pipeline before exercising touch input on the mesh.
      expect((await sample()).count).toBeGreaterThan(50)
      await page.keyboard.press('v')
      await page.waitForFunction(() => !(globalThis as Browser)['__automata'].state().game.splat)
      expect((await sample()).count).toBeGreaterThan(50)
    }
    const yaw = () => page.evaluate(() => (globalThis as Browser)['__automata'].state().game.yaw)
    async function drag() {
      await canvas.evaluate(async (target) => {
        const send = (type: string, clientX: number) =>
          target.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerType: 'touch',
              pointerId: 5,
              clientX,
              clientY: 150,
            }),
          )
        if (!send('pointerdown', 80) || !send('pointermove', 150)) throw Error('Canvas drag intercepted')
        await new Promise(requestAnimationFrame)
        send('pointerup', 150)
        await new Promise(requestAnimationFrame)
      })
      await expect.poll(yaw).not.toBe(0)
    }
    await drag()
    await pad(11)
    await expect.poll(yaw).toBe(0)
    await pad(-1)
    await drag()
    await canvas.evaluate(async (target) => {
      // The floating stick owns the lower left quadrant in landscape.
      const box = target.getBoundingClientRect()
      const clientX = box.left + box.width * 0.55
      const clientY = box.top + box.height * 0.4
      const tap = { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 6, clientX, clientY }
      for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup'])
        if (!target.dispatchEvent(new PointerEvent(type, tap))) throw Error('Canvas double tap intercepted')
      await new Promise(requestAnimationFrame)
    })
    await expect.poll(yaw).toBe(0)
    // Headless pages reject native lock. Exercise the canvas listener and the browser change event.
    await canvas.evaluate((target) => {
      function lock(active: boolean) {
        Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: active ? target : null })
        document.dispatchEvent(new Event('pointerlockchange'))
      }
      target.requestPointerLock = async () => lock(true)
      document.exitPointerLock = () => lock(false)
    })
    await canvas.click()
    await page.waitForFunction(() => !!document.pointerLockElement)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.pointerLockElement)

    if (info.project.name === 'computer' && backend === 'webgl2') {
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.keyboard.press('Shift')
      const keys = page.locator('.automata-controls-banner .slide[aria-current=true]')
      await expect(keys.locator('kbd').last()).toHaveText('Esc')
      expect(
        await keys.evaluate((strip) => {
          const last = strip.querySelectorAll('kbd')
          const cap = last[last.length - 1]!.getBoundingClientRect()
          const view = strip.getBoundingClientRect()
          return cap.right <= view.right && cap.bottom <= view.bottom && cap.left >= view.left
        }),
      ).toBe(true)
    }
    if (await button('Pause').isVisible()) await button('Pause').click()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].screen() === 'pause')
    const memory = await page.evaluate(() => {
      const { look } = (globalThis as Browser)['__automata3D']
      const { width, height } = look.targets()
      const before = look.bytes()
      look.resize(80, 60)
      const small = look.bytes()
      look.resize(width, height)
      const after = look.bytes()
      for (let i = 0; i < 8; i++) look.frameTime(28)
      const reduced = look.targets().width
      for (let i = 0; i < 36; i++) look.frameTime(9)
      const recovered = look.targets().width
      look.close()
      look.close()
      return { width, before, small, after, reduced, recovered, closed: look.bytes() }
    })
    expect(memory.before).toBeGreaterThan(memory.small)
    expect(memory.after).toBe(memory.before)
    expect(memory.reduced).toBeLessThan(memory.width)
    expect(memory.recovered).toBe(memory.width)
    expect(memory.closed).toBe(0)
    expect(errors).toEqual([])
    if (medium) {
      // Only the sampled colours are needed while the second renderer starts.
      await page.close()
      const low = await browser.newPage({ hasTouch: true, viewport: { width: 640, height: 360 } })
      try {
        await routeGallery(low, folder, 'webgl2')
        await low.goto('http://localhost/modern/')
        await low.waitForFunction(() => !!(globalThis as Browser)['__automata3D'])
        await low.getByRole('button', { name: /^(Tap|Click) to try$/ }).tap()
        await low.getByRole('button', { name: 'Start', exact: true }).tap()
        await low.waitForFunction(() => (globalThis as Browser)['__automata3D'].tier() === 'low')
        expect(await low.evaluate(() => (globalThis as Browser)['__automata3D'].renderer())).toBe('webgl2')
        const colours = await bayColours(low)
        for (const [index, rgb] of colours.entries())
          for (const [channel, value] of rgb.entries())
            expect(
              Math.abs(value - medium[index]![channel]!),
              'Bay RGB ' + index + ' channel ' + channel,
            ).toBeLessThanOrEqual(3)
      } finally {
        await low.close()
      }
    }
  })

for (const [backend, level] of [
  ['webgl2', 1],
  ['webgpu', 1],
  ['webgpu', 2],
  ['webgpu', 3],
] as const)
  test(
    'RST-87 compare a probe-lit box with the lightmapped terrace at four stations ' + backend + ' ' + level,
    async ({ page }, info) => {
      test.setTimeout(180000)
      page.setDefaultTimeout(60000)
      const folder = info.outputPath('modern')
      await buildModern(folder)
      await routeGallery(page, folder, backend)
      await page.setViewportSize({ width: 640, height: 360 })
      await page.goto('http://localhost/modern/')
      await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D']?.stage)
      await page.getByRole('button', { name: /to try/ }).tap()
      await page.getByRole('button', { name: 'Start', exact: true }).tap()
      await page.waitForFunction(() => (globalThis as Browser)['__automata'].screen() === 'play')
      const measurements = await page.evaluate(async (quality) => {
        const view = (globalThis as Browser)['__automata3D']
        view.path.quality = quality
        view.stage.quality(quality)
        // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs inside the page
        const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
        const stations = []
        for (const phase of [0, 1 / 6, 1 / 3, 1 / 2]) {
          view.path.phase = phase
          // oxlint-disable-next-line no-await-in-loop -- each pose needs its own rendered frame
          await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
          // oxlint-disable-next-line no-await-in-loop -- inspect before advancing the camera
          const { width, height, owner, colour } = await view.read()
          if (owner.includes(4)) throw Error('Hall wall visible behind the terrace box')
          const box = [],
            wall = []
          for (let y = 0; y < height; y++) {
            const row = owner.subarray(y * width, (y + 1) * width)
            const first = row.indexOf(2002),
              last = row.lastIndexOf(2002)
            if (first < 0 || last - first < 16 || y < height * 0.55 || y > height * 0.68) continue
            const span = last - first
            for (let x = 0; x < width; x++) {
              const slot = (y * width + x) * 4
              const light = 0.2126 * colour[slot]! + 0.7152 * colour[slot + 1]! + 0.0722 * colour[slot + 2]!
              const u = (x - first) / span
              if (row[x] === 2002 && u > 0.3 && u < 0.7) box.push(light)
              if (row[x] === 9 && u > -0.55 && u < -0.15) wall.push(light)
            }
          }
          stations.push({ box: mean(box), wall: mean(wall), count: Math.min(box.length, wall.length) })
        }
        return { backend: view.renderer(), tier: view.tier(), stations }
      }, level)
      expect(measurements.backend).toBe(backend)
      expect(measurements.tier).toBe(['low', 'medium', 'high'][level - 1])
      console.log(
        backend,
        measurements.tier,
        measurements.stations.map(({ box, wall }) => (100 * Math.abs(box - wall)) / wall),
      )
      for (const { box, wall, count } of measurements.stations) {
        expect(count).toBeGreaterThan(50)
        expect(wall).toBeGreaterThan(50)
        expect(Math.abs(box - wall) / wall).toBeLessThan(0.1)
      }
    },
  )
