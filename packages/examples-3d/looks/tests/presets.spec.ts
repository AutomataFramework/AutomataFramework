import { chooseGalleryLanguage } from '../../camera/start.ts'
import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { buildLooks } from '../../../../scripts/preview.ts'
import { paceFrames } from '../../camera/pace.ts'
import type { GalleryStage as Stage3D } from '../../camera/src/stage.ts'
import type { Targets } from '@automataframework/3d'
import type * as core from '@automataframework/core'

type Host = typeof globalThis & {
  __automata3D: {
    stage: Stage3D
    read(): Promise<Targets>
    step: typeof core.step
    newState: typeof core.newState
    hostOf: typeof core.hostOf
    hash: typeof core.hashState
  }
}
test.use({
  hasTouch: true,
  // The HUD lays out a single row only when its container is at most 240px tall.
  viewport: { width: 640, height: 320 },
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
for (const backend of ['webgl2', 'webgpu']) {
  test('RST-25 RST-46 courtyard moods, textures and replay on ' + backend, async ({ page }, info) => {
    test.setTimeout(480000)
    page.setDefaultTimeout(60000)
    const folder = info.outputPath('looks')
    await buildLooks(folder)
    await paceFrames(page)
    await page.route('http://localhost/looks/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(7) || 'index.html') }),
    )
    const manifest = JSON.parse(readFileSync(join(folder, 'automata.json'), 'utf8'))
    await page.route('http://localhost/looks/automata.json', (route) =>
      route.fulfill({
        json: { ...manifest, look3D: { preset: 'vintage', textureFilter: 'nearest' } },
      }),
    )
    await page.addInitScript((api) => {
      // Touch emulation can report zero touch points, which selects the desktop camera.
      if (!navigator.maxTouchPoints) Object.defineProperty(navigator, 'maxTouchPoints', { value: 1 })
      if (api === 'webgl2') Object.defineProperty(navigator, 'gpu', { value: undefined })
    }, backend)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (/invalid shader|validation error/i.test(message.text())) errors.push(message.text())
    })
    await page.goto('http://localhost/looks/?touch')
    const button = (name: RegExp | string) => page.getByRole('button', { name, exact: true })
    await button(/to try/).tap()
    await chooseGalleryLanguage(page)
    await button('Start').tap()
    await page.waitForFunction(() => window['__automata'].screen() === 'play')
    expect(
      await page.evaluate(() => {
        const { stage } = (globalThis as Host)['__automata3D']
        if (stage.look3D().textureFilter !== 'nearest') throw Error('The manifest override was lost.')
        stage.setLook3D({ textureFilter: 'bilinear' })
        stage.quality(1)
        return stage.rendererName3D()
      }),
    ).toBe(backend)
    const chips = page.locator('.words-chip')
    await expect(chips).toHaveCount(4)
    const row = await chips.evaluateAll((elements) =>
      elements.map((element) => {
        const { top, height, left, right } = element.getBoundingClientRect()
        return { label: element.getAttribute('aria-label'), top, height, left, right }
      }),
    )
    expect(row.map((chip) => chip.label)).toEqual(['Body: Mesh', 'Style: Vintage', 'Sky: Day', 'Art: Source'])
    for (const [index, chip] of row.entries()) {
      expect(chip.top).toBe(row[0]!.top)
      expect(chip.height).toBe(row[0]!.height)
      expect(chip.left).toBeGreaterThan(row[index - 1]?.right ?? 0)
      expect(chip.right).toBeLessThan(640)
    }
    // Keep the original courtyard framing for the lighting comparisons.
    await page.setViewportSize({ width: 640, height: 360 })
    await button('Splat').tap()
    await expect(page.getByRole('group', { name: 'Body: Splat' })).toBeVisible({ timeout: 30000 })
    // Sample the touch release before using the keyboard binding for the same action.
    const pressed = await page.evaluate(() => window['__automata'].state().tick)
    await page.waitForFunction((tick) => window['__automata'].state().tick > tick, pressed)
    await page.keyboard.press('v')
    await expect(page.getByRole('group', { name: 'Body: Mesh' })).toBeVisible({ timeout: 30000 })
    // Switch back to touch off the controls so the banner resizes before the first sky sample.
    await page.touchscreen.tap(320, 180)
    await expect(page.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'touch')
    async function sample() {
      return page.evaluate(async () => {
        const { stage, read } = (globalThis as Host)['__automata3D']
        const { colour, owner } = await read()
        let light = 0,
          warmth = 0,
          floor = 0,
          count = 0
        for (const [i, id] of owner.entries()) {
          const red = colour[i * 4]!,
            green = colour[i * 4 + 1]!,
            blue = colour[i * 4 + 2]!
          const value = red + green + blue
          light += value
          warmth += red - blue
          if (id === 1) {
            floor += value
            count++
          }
        }
        return {
          light: light / owner.length,
          warmth: warmth / owner.length,
          floor: floor / count,
          mood: stage
            .look3D()
            .atmosphere.replace(/^vintage-/, '')
            .replace('-outdoors', ''),
        }
      })
    }
    async function changeSky(mood: string) {
      await button('Sky').tap()
      await expect(page.getByRole('group', { name: 'Sky: ' + mood[0]!.toUpperCase() + mood.slice(1) })).toBeVisible({
        timeout: 30000,
      })
    }
    async function check(look: 'vintage' | 'modern') {
      const day = await sample()
      expect(day.mood).toBe('day')
      let rainLight = 0
      for (const [mood, value, hue] of [
        ['dusk', -1, 1],
        ['night', -1, -1],
        ['rain', 1, -1],
        ['fog', 1, -1],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop -- advance the same sky one station at a time
        await changeSky(mood)
        // oxlint-disable-next-line no-await-in-loop
        const frame = await sample()
        expect(frame.mood).toBe(mood)
        expect(Math.sign(frame.light - day.light), mood).toBe(value)
        expect(Math.sign(frame.warmth - day.warmth), mood).toBe(hue)
        if (mood === 'rain') {
          // Overcast fill cools both courtyards. Wet Vintage paving absorbs more of that light.
          if (look === 'vintage') expect(frame.floor).toBeLessThan(day.floor)
          else expect(frame.floor).toBeGreaterThan(day.floor)
          expect(frame.warmth).toBeLessThan(day.warmth - 20)
          rainLight = frame.light
        }
        if (mood === 'fog') expect(frame.light).toBeGreaterThan(rainLight)
      }
      await changeSky('day')
      await button('Textures').tap()
      await expect(page.getByRole('group', { name: 'Art: Palette' })).toBeAttached({ timeout: 30000 })
      expect((await sample()).light).not.toEqual(day.light)
      await button('Textures').tap()
      await expect(page.getByRole('group', { name: 'Art: Source' })).toBeVisible({ timeout: 30000 })
    }
    await check('vintage')
    await button('Style').tap()
    await expect(page.getByRole('group', { name: 'Style: Modern' })).toBeVisible({ timeout: 30000 })
    await check('modern')
    const runs = await page.evaluate(() => {
      const { stage, newState, hostOf, step, hash } = (globalThis as Host)['__automata3D']
      return new Promise<string[][]>((resolve, reject) => {
        const draw = stage.draw
        stage.draw = (game, state) => {
          stage.draw = draw
          draw(
            {
              ...game,
              draw() {
                try {
                  function run(preset: 'vintage' | 'modern', tier: 1 | 2 | 3, switching = false) {
                    stage.quality(tier)
                    stage.setLook3D(preset)
                    const hashes: string[] = []
                    let current = newState(game, { seed: 7, players: 1 }, hostOf(state))
                    for (let tick = 0; tick < 91; tick++) {
                      const down = switching && tick % 30 === 0 ? ['switch-look', 'textures'] : []
                      current = step(game, current, [{ down, sticks: { look: [0.1, 0] } }])
                      if (Object.keys(current.game as object).length) throw Error('Visual state leaked into the game')
                      if (tick % 30 === 0) {
                        if (switching) {
                          const retro = tick % 60 === 0
                          const { lighting, textures } = stage.look3D()
                          if (
                            lighting !== (retro ? 'retro' : 'physical') ||
                            textures !== (retro ? 'palette' : 'source')
                          )
                            throw Error(`Replay missed a switch at ${tick}: ${lighting}, ${textures}`)
                        }
                        draw(game, current)
                      }
                      hashes.push(hash(current))
                    }
                    return hashes
                  }
                  resolve([
                    run('vintage', 1),
                    run('modern', 1),
                    run('modern', 2),
                    run('modern', 3),
                    run('modern', 1, true),
                  ])
                } catch (error) {
                  reject(error)
                }
              },
            },
            state,
          )
        }
      })
    })
    expect(runs[0]).toHaveLength(91)
    for (const run of runs) expect(run).toEqual(runs[0])
    expect(errors).toEqual([])
  })
}
