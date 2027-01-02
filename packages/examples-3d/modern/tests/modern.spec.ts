import { chooseGalleryLanguage } from '../../camera/start.ts'
import { chromium3DLaunchOptions, limitExtensions } from '../../../../scripts/chromium-3d.ts'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import { buildModern } from '../../../../scripts/preview.ts'
import { paceFrames } from '../../camera/pace.ts'
import type { Targets } from '@automataframework/3d'
import { graphOutline, type LookControls } from '@automataframework/3d/look'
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
    look: LookControls
    read(): Promise<Targets>
    renderer(): string
  }
}
// Cover browser context setup too. A timeout set inside the gallery starts after setup.
test.describe.configure({ timeout: 360000 })
test.use({
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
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
    // Terrace back wall and the skinned figure, across graphics tiers.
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
        let drawingCards = false
        const begin = encoder.beginRenderPass
        encoder.beginRenderPass = function (descriptor) {
          const colours = Array.from(descriptor.colorAttachments)
          const depth = descriptor.depthStencilAttachment
          const load = depth?.depthLoadOp ?? 'clear'
          const clearCards = this.label === 'clear' && load === 'load' && colours.length === 1
          if (clearCards) drawingCards = true
          if (depth?.depthLoadOp === 'clear' || (!depth && colours[0]?.loadOp === 'clear')) drawingCards = false
          const cardScreen = drawingCards && !depth && colours.length === 1
          host.passes.push(clearCards ? 'card clear' : cardScreen ? 'card screen' : 'render')
          const colourLoad = clearCards ? 'clear' : cardScreen ? 'load' : load
          if (colours.some((entry) => entry?.loadOp !== colourLoad || entry.storeOp !== 'store'))
            throw Error('Unexpected colour load/store')
          if (depth) {
            if (depth.depthStoreOp !== 'store') throw Error('Expected stored depth for readback')
            host.forward.push(clearCards ? 'clear colour, load depth' : load + ' ' + colours.length)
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
    await chooseGalleryLanguage(page)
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
    const fullscreen = await page.evaluate(
      () =>
        document.fullscreenEnabled === true ||
        ('webkitFullscreenEnabled' in document && document.webkitFullscreenEnabled === true),
    )
    if (info.project.name === 'tablet' && !fullscreen) await expect(button('Full screen')).toHaveCount(0)
    else await expect(button('Full screen')).toBeVisible()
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
          samples: owner.some((id) => id >= 1000 && id < 1020),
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
    expect(first.samples).toBe(false)
    const medium = backend === 'webgpu' && info.project.name === 'computer' ? await bayColours(page) : undefined
    async function passes(tier: Parameters<typeof graphOutline>[0]) {
      const attachments = await page.evaluate(async () => {
        const host = globalThis as Browser
        await new Promise(requestAnimationFrame)
        host.forward.length = host.passes.length = 0
        await new Promise(requestAnimationFrame)
        return {
          forward: host.forward,
          passes: host.passes,
          trace: host['__automata3D'].stage.trace3D(),
        }
      })
      const graph = graphOutline(tier, { fade: false, photo: false })
      const shadows = Array.from({ length: graph.cascades }, (_, index) => 'shadow-cascade-' + (index + 1))
      const local = tier === 'high' ? ['shadow-local-1'] : []
      // The first inspection shows the mesh. The player switches to splats before High and Low.
      const mesh = tier === 'medium'
      // Ten folded wisps, four lid strips and seven full-screen triangles.
      const cardTriangles = 10 * 8 + 4 * 16 + 7
      const cards = attachments.trace.filter((row) => row.node === 'late-cards')
      expect(cards).toMatchObject([
        mesh
          ? { skipped: false, passes: 8, draws: 12, triangles: cardTriangles }
          : { skipped: true, reason: 'no late draw', passes: 0, draws: 0, triangles: 0 },
      ])
      expect(attachments.trace.filter((row) => row.skipped)).toEqual(mesh ? [] : cards)
      const active = attachments.trace.filter((row) => !row.skipped)
      expect(active.map(({ node }) => node).toSorted()).toEqual(
        [
          ...shadows,
          ...local,
          ...graph.full,
          ...graph.smaller,
          ...graph.compute,
          ...(mesh ? ['late-cards'] : []),
        ].toSorted(),
      )
      // Only the first tile clears the shadow atlas. Each point lamp draws six faces.
      const tiles = shadows.length + local.length * 6
      expect(attachments.forward).toEqual([
        'clear 0',
        ...Array<string>(tiles - 1).fill('load 0'),
        'clear ' + graph.formats.length,
        'load 1',
        ...(mesh ? ['clear colour, load depth', 'load 1'] : []),
      ])
      expect(attachments.passes.filter((pass) => pass === 'compute')).toHaveLength(
        tier === 'high' ? 3 : graph.compute.length,
      )
      // Presentation copies the target once. Mesh cards also clear their colour without clearing scene depth.
      const cardStart = attachments.passes.indexOf('card clear')
      if (mesh) {
        expect(cardStart).toBeGreaterThan(0)
        expect(attachments.passes.slice(cardStart)).toEqual([
          'card clear',
          'render',
          ...Array<string>(7).fill('card screen'),
          'render',
        ])
      } else expect(cardStart).toBe(-1)
      const passesInGraph = attachments.trace.reduce((total, step) => total + step.passes, 0)
      expect(attachments.passes).toHaveLength(passesInGraph + 1 + Number(mesh))
    }
    if (backend === 'webgpu') await passes('medium')

    expect(first.format).toBe(backend === 'webgpu' ? 'rgba16float' : 'rgba8unorm')
    expect(Math.min(first.count, first.wall)).toBeGreaterThan(20)
    async function walkTo(progress: 0 | 1) {
      await button('Walk').tap()
      await page.waitForFunction((end) => (globalThis as Browser)['__automata'].state().game.progress === end, progress)
    }
    await walkTo(1)
    const dark = await sample()

    expect(dark.mean).toBeLessThan(first.mean)
    if (info.project.name === 'computer') {
      expect(await lantern(page)).toBeGreaterThan(50)
      await walkTo(0)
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
      async function changeMood(mood: string, action = 'Mood') {
        await button(action).tap()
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
      await changeMood('snowfall')
      await changeMood('day', 'Walk')
      await expect(page.getByRole('group', { name: 'View: Bay', exact: true })).toBeVisible()
      await walkTo(1)
      await walkTo(0)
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
    // Compare two drawn Low frames. The first mesh draw allocates one RGBA8 card target.
    if (info.project.name !== 'computer') {
      await page.keyboard.press('v')
      await page.waitForFunction(() => !(globalThis as Browser)['__automata'].state().game.splat)
      expect((await sample()).count).toBeGreaterThan(50)
    }
    const resize = await page.evaluate(async () => {
      const { look } = (globalThis as Browser)['__automata3D']
      const { width, height } = look.targets()
      const before = look.bytes()
      look.resize(80, 60)
      const small = look.bytes()
      look.resize(width, height)
      const cold = look.bytes()
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      return { width, height, before, small, cold, after: look.bytes() }
    })
    expect(resize.before).toBeGreaterThan(resize.small)
    expect(resize.before - resize.cold).toBe(resize.width * resize.height * 4)
    expect(resize.after).toBe(resize.before)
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
      const { width } = look.targets()
      for (let i = 0; i < 8; i++) look.frameTime(28)
      const reduced = look.targets().width
      for (let i = 0; i < 36; i++) look.frameTime(9)
      const recovered = look.targets().width
      look.close()
      look.close()
      return { width, reduced, recovered, closed: look.bytes() }
    })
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
        await low.waitForFunction(() => !!(globalThis as Browser)['__automata3D'], undefined, { timeout: 60000 })
        await low.getByRole('button', { name: /^(Tap|Click) to try$/ }).tap()
        await chooseGalleryLanguage(low)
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
      await chooseGalleryLanguage(page)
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

for (const backend of ['webgpu', 'webgl2'])
  test('Live Bay monitor on ' + backend, async ({ page }, info) => {
    page.setDefaultTimeout(60000)
    const folder = info.outputPath('modern')
    await buildModern(folder)
    await routeGallery(page, folder, backend)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' || /validation error|invalid shader/i.test(message.text()))
        errors.push(message.text())
    })
    await page.setViewportSize({ width: 640, height: 360 })
    await page.goto('http://localhost/modern/')
    await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D']?.stage)
    await page.getByRole('button', { name: /to try/ }).tap()
    await chooseGalleryLanguage(page)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Start').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].screen() === 'play')
    await button('Walk').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.progress === 1)
    await button('Walk').tap()
    await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.progress === 0)
    await expect(page.getByRole('group', { name: 'View: Pool', exact: true })).toBeVisible()
    await button('Walk').tap()
    await expect(page.getByRole('group', { name: 'View: Box', exact: true })).toBeVisible()
    await button('Walk').tap()
    await expect(page.getByRole('group', { name: 'View: Monitor', exact: true })).toBeVisible()
    const result = await page.evaluate(async () => {
      const { stage } = (globalThis as Browser)['__automata3D']
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const first = await stage.readScreen3D()
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const second = await stage.readScreen3D()
      const { width, height } = stage.canvas
      let changed = 0
      for (let y = Math.floor(height * 0.38); y < height * 0.62; y++)
        for (let x = Math.floor(width * 0.4); x < width * 0.6; x++) {
          const index = 4 * (y * width + x)
          if (Math.abs(first[index]! - second[index]!) > 8) changed++
        }
      return {
        changed,
        nodes: stage
          .trace3D()
          .filter((row) => !row.skipped)
          .map((row) => row.node),
      }
    })
    await page.screenshot({ path: info.outputPath('monitor.png') })
    expect(errors).toEqual([])
    expect(result.nodes).toContain('Bay camera/forward')
    expect(result.changed).toBeGreaterThan(30)
    await button('Walk').tap()
    await expect(page.getByRole('group', { name: 'View: One engine', exact: true })).toBeVisible({ timeout: 60000 })
    await expect(page.getByRole('group', { name: 'Mood: Lighting' })).toBeVisible({ timeout: 60000 })
    await button('Splat').tap()
    await expect(page.getByRole('group', { name: 'Splat: Painted' })).toBeVisible({ timeout: 60000 })
    await button('Mood').tap()
    await expect(page.getByRole('group', { name: 'Mood: Post' })).toBeVisible({ timeout: 60000 })
    await button('Splat').tap()
    await expect(page.getByRole('group', { name: 'Splat: Screen' })).toBeVisible({ timeout: 60000 })
    await button('Style').tap()
    await expect(page.getByRole('group', { name: 'Style: Vintage' })).toBeVisible({ timeout: 60000 })
    await page.screenshot({ path: info.outputPath('one-engine.png') })
    await button('Walk').tap()
    await expect(page.getByRole('group', { name: 'View: Bay', exact: true })).toBeVisible()
    expect(errors).toEqual([])
    expect(
      await page.evaluate(() =>
        (globalThis as Browser)['__automata3D'].stage.trace3D().some((row) => row.node.startsWith('Bay camera/')),
      ),
    ).toBe(false)
  })

test('one engine opens directly with cross-preset switches', async ({ page }, info) => {
  const folder = info.outputPath('modern')
  await buildModern(folder)
  await routeGallery(page, folder, 'webgl2')
  await page.setViewportSize({ width: 844, height: 390 })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(
    'http://localhost/modern/?station=one-engine&look=vintage&lighting=physical&post=screen&fog=height&vertexSnap=120&palette=true',
  )
  await page.getByRole('button', { name: /to try/ }).tap({ timeout: 120000 })
  await chooseGalleryLanguage(page)
  await page.getByRole('button', { name: 'Start', exact: true }).tap({ timeout: 120000 })
  await expect(page.getByRole('group', { name: 'View: One engine' })).toBeVisible({ timeout: 60000 })
  const read = () => page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.look3D())
  expect(await read()).toMatchObject({
    preset: 'vintage',
    lighting: 'physical',
    textures: 'palette',
    vertexSnap: 120,
    passes: { medium: { post: 'screen', fogModel: 'height', paletteTable: 64 } },
  })
  await page.getByRole('button', { name: 'Style', exact: true }).tap()
  await expect.poll(read, { timeout: 60000 }).toMatchObject({ preset: 'modern', lighting: 'physical', vertexSnap: 120 })
  expect((await read()).filters).toContainEqual(expect.objectContaining({ name: 'paletteSnap', on: true }))
  await page.screenshot({ path: info.outputPath('one-engine-direct.png') })
  expect(errors).toEqual([])
})

test('Station 2 switches the weather layers and returns to the bay', async ({ page }, info) => {
  await paceFrames(page)
  const folder = info.outputPath('modern')
  await buildModern(folder)
  await routeGallery(page, folder, 'webgl2')
  await page.setViewportSize({ width: 844, height: 390 })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('http://localhost/modern/?station=weather')
  await page.getByRole('button', { name: /to try/ }).tap({ timeout: 120000 })
  await chooseGalleryLanguage(page)
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).tap({ timeout: 60000 })
  const group = (name: string) => expect(page.getByRole('group', { name, exact: true })).toBeVisible({ timeout: 60000 })
  await tap('Start')
  await group('View: 2 \u00b7 Weather')
  await page.waitForFunction(
    () =>
      (globalThis as Browser)['__automata3D'].stage.trace3D().some((row) => row.node === 'late-cards' && row.draws > 0),
    undefined,
    { timeout: 60000 },
  )
  await page.screenshot({ path: info.outputPath('weather.png'), timeout: 60000 })
  for (const key of [
    'Sky',
    'Fog',
    'Clouds',
    'Rain',
    'Wet ground',
    'Snow cover',
    'Glints & halo',
    'Spindrift',
    'Sheets',
  ]) {
    // oxlint-disable-next-line no-await-in-loop -- Each input acts on the current layer.
    await group('Mood: ' + key)
    // oxlint-disable-next-line no-await-in-loop -- Switch the selected layer before advancing.
    await tap('Splat')
    // oxlint-disable-next-line no-await-in-loop -- Read the new state before advancing.
    await group('Splat: ' + (key === 'Rain' ? 'On' : 'Off'))
    // oxlint-disable-next-line no-await-in-loop -- Advance one switch at a time.
    await tap('Mood')
  }
  await tap('Walk')
  await group('View: Bay')
  expect(errors).toEqual([])
})
