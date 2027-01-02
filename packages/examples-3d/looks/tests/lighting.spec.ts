import { chooseGalleryLanguage } from '../../camera/start.ts'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import type { Stage3D, Targets } from '@automataframework/3d'
import { buildLooks, buildModern, buildOrbit, buildProps, buildSectors } from '../../../../scripts/preview.ts'
import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
type Pools = { strength: number }[]
type Browser = typeof globalThis & {
  __automata: { state(): { game: { progress: number } } }
  __automata3D: {
    camera: { yaw: number; fades: Record<string, number> }
    stage: Stage3D & { setQuality?: Stage3D['quality']; contactPools?: Pools }
    read(when?: () => boolean): Promise<Targets>
    path?: { quality: number }
    contactPools?: Pools
    points: { power: { physical: number } }[]
  }
}
test.use({
  hasTouch: true,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
  viewport: { width: 640, height: 480 },
  reducedMotion: 'reduce',
  deviceScaleFactor: 1,
  isMobile: false,
})
const builds = { looks: buildLooks, props: buildProps, orbit: buildOrbit, modern: buildModern, sectors: buildSectors }
async function measure(
  page: Page,
  owners: number[],
  comparison: 'day' | 'contact' | 'lamps' = 'day',
  joins: [number, number, 'x' | 'y'][] = [],
) {
  return page.evaluate(
    async ({ ids, mode, joints }) => {
      const view = (globalThis as Browser)['__automata3D']
      const hdr = view.stage.look3D().lighting === 'physical' && view.stage.quality3D() > 1
      const settle = async () => {
        // Refit at the same pixel ratio so both HDR samples start with empty history and identical framing.
        if (hdr && mode !== 'day') view.stage.limitPixelRatio(devicePixelRatio)
        for (let i = 0; i < 3; i++) {
          // oxlint-disable-next-line no-await-in-loop -- let temporal history settle after each change
          await new Promise(requestAnimationFrame)
        }
        return view.read()
      }
      const frame = await settle()
      const { width, height, owner, colour } = frame
      const pools = view.contactPools ?? view.stage.contactPools ?? []
      const strengths = pools.map((pool) => pool.strength)
      const lamps = view.points ?? []
      const powers = lamps.map((lamp) => lamp.power.physical)
      if (mode === 'contact') for (const pool of pools) pool.strength = 0
      if (mode === 'lamps') for (const lamp of lamps) lamp.power.physical = 0
      const reference = mode === 'day' ? frame : await settle()
      pools.forEach((pool, i) => (pool.strength = strengths[i]!))
      lamps.forEach((lamp, i) => (lamp.power.physical = powers[i]!))
      const linear = Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4))
      function value(pixels: Uint8Array, i: number) {
        return (
          0.2126 * linear[pixels[4 * i]!]! + 0.7152 * linear[pixels[4 * i + 1]!]! + 0.0722 * linear[pixels[4 * i + 2]!]!
        )
      }
      const lightness = (i: number) => 116 * Math.cbrt(value(colour, i)) - 16
      const corner = { peak: 0, rows: 0 }
      // Compare both sides of the joint with the same owners five pixels inward.
      function seam(left: number, right: number, step: number) {
        let samples = 0,
          difference = 0
        for (let i = 6 * step; i < owner.length - 5 * step; i++) {
          if (step === 1 && (i % width < 6 || i % width >= width - 5)) continue
          if (
            owner[i - step] !== left ||
            owner[i] !== right ||
            owner[i - 6 * step] !== left ||
            owner[i + 5 * step] !== right
          )
            continue
          // A thin leak on Box wall 9 can escape the seam average. Skip the floor junction.
          if (left === 8 && right === 9 && i % width < width - 9 && owner[i + 9] === 9 && owner[i + width] !== 3) {
            corner.rows++
            const wall = lightness(i + 9)
            for (let x = 3; x <= 8; x++) corner.peak = Math.max(corner.peak, lightness(i + x) - wall)
          }
          difference += lightness(i - 6 * step) + lightness(i + 5 * step) - lightness(i - step) - lightness(i)
          samples++
        }
        if (samples < 15) throw Error('Missing joint ' + left + ' / ' + right)
        return difference / (2 * samples)
      }
      const differences = joints.map(([left, right, axis]) => seam(left, right, axis === 'x' ? 1 : width))
      return ids.map((id) => {
        let crushed = 0,
          green = 0,
          near = 0,
          middle = 0,
          nearCount = 0,
          middleCount = 0
        let count = 0,
          sum = 0,
          luma = 0,
          warm = 0,
          signal = 0,
          energy = 0,
          clipped = 0,
          contact = 0,
          clear = 0,
          samples = 0
        const bottom = Math.floor(owner.lastIndexOf(id) / width)
        const top = Math.floor(owner.indexOf(id) / width)
        for (let i = 0; i < width * height; i++) {
          if (owner[i] !== id) continue
          const light = value(colour, i)
          sum += light
          luma += 0.2126 * colour[4 * i]! + 0.7152 * colour[4 * i + 1]! + 0.0722 * colour[4 * i + 2]!
          if (light < 0.012) crushed++
          if (id >= 3000 && id < 4000) green += colour[4 * i + 1]! - Math.max(colour[4 * i]!, colour[4 * i + 2]!)
          if (id === 1 && mode !== 'contact') {
            // Equal-width patches at the same depth on the floor, excluding fixtures and feet.
            const hall = location.pathname.startsWith('/sectors/')
            const dx = Math.abs((i % width) / width - 0.5)
            if (Math.abs(Math.floor(i / width) / height - (hall ? 0.81 : 0.88)) < 0.06) {
              if (Math.abs(dx - (hall ? 0.233 : 0.32)) < 0.05) {
                near += light
                nearCount++
              } else if (dx < 0.05) {
                middle += light
                middleCount++
              }
            }
          }
          count++
          if (colour[i * 4]! >= 254) clipped++
          if (owner[i + 1] === id && owner[i + 6] === id && i % width < width - 6) {
            energy += (light - value(colour, i + 1)) ** 2
            signal += (light - value(colour, i + 6)) ** 2
          }
          if (reference.owner[i] === id) {
            const red = colour[4 * i]! - reference.colour[4 * i]!
            const blue = colour[4 * i + 2]! - reference.colour[4 * i + 2]!
            if (red > blue + 8 && light > value(reference.colour, i) + 0.012) warm++
          }
          // One target pixel immediately below the bottom contour, within 5 cm
          // of the feet or the crate's front edge at the fixed showcase cameras.
          const below = i + width
          if (
            mode === 'contact' &&
            Math.floor(i / width) >= bottom - (bottom - top) * 0.025 &&
            owner[below] === 1 &&
            reference.owner[below] === 1
          ) {
            contact += value(colour, below)
            clear += value(reference.colour, below)
            samples++
          }
        }
        if (!count) throw Error('Missing surface ' + id)
        const mean = sum / count
        return {
          id,
          count,
          mean,
          luma: luma / count,
          green: green / count,
          poolRatio: nearCount && middleCount ? near / nearCount / (middle / middleCount) : 0,
          crushed: crushed / count,
          differences,
          corner,
          lightness: 116 * Math.cbrt(mean) - 16,
          detail: Math.sqrt(signal / count),
          noise: energy / signal,
          warm,
          clipped: clipped / count,
          samples,
          darkening: 1 - contact / clear,
        }
      })
    },
    { ids: owners, mode: comparison, joints: joins },
  )
}
function textured(rows: Awaited<ReturnType<typeof measure>>) {
  for (const row of rows) {
    expect(row.count).toBeGreaterThan(200)
    expect(row.detail).toBeGreaterThan(0.001)
    expect(row.noise).toBeLessThan(0.9)
  }
}
for (const backend of ['webgl2', 'webgpu']) {
  for (const name of Object.keys(builds) as (keyof typeof builds)[]) {
    test(name + ' surface lighting and grounding on ' + backend, async ({ page }, info) => {
      test.setTimeout(420000)
      page.setDefaultTimeout(60000)
      const folder = info.outputPath(name)
      await builds[name](folder)
      await page.route('http://localhost/' + name + '/**', (route) =>
        route.fulfill({
          path: join(folder, new URL(route.request().url()).pathname.slice(name.length + 2) || 'index.html'),
        }),
      )
      if (backend === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      const tap = (label: string | RegExp) => page.getByRole('button', { name: label, exact: true }).tap()
      const open = async (look: string) => {
        await page.goto('http://localhost/' + name + '/?look=' + look)
        await tap(/to try/)
        if (name === 'modern' || name === 'looks') await chooseGalleryLanguage(page)
        await tap('Start')
        await page.waitForFunction(() => window['__automata'].screen() === 'play')
        expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.rendererName3D())).toBe(backend)
      }
      const quality = async (desired: 1 | 2 | 3) =>
        page.evaluate(async (level) => {
          const { stage, path, camera, read } = (globalThis as Browser)['__automata3D']
          if (path) path.quality = level
          stage.setQuality ??= stage.quality
          stage.quality = () => stage.setQuality!(level)
          stage.quality(level)
          if (location.pathname.startsWith('/orbit/')) {
            await read(() => camera.fades['gallery-0'] === 0 && Object.values(camera.fades).every((fade) => fade === 0))
            // The touch strip can refit the stage during the fade and crop the angled wall joint.
            stage.fit(640, 332)
          }
          return stage.quality3D()
        }, desired)
      const levels = backend === 'webgl2' ? ([1] as const) : ([1, 2, 3] as const)
      if (name === 'sectors') {
        await open('modern')
        expect(await quality(backend === 'webgpu' ? 3 : 1)).toBe(backend === 'webgpu' ? 3 : 1)
        const [day] = await measure(page, [1])
        await tap('Sky')
        await tap('Sky')
        await page.evaluate(async () => {
          const { stage, read } = (globalThis as Browser)['__automata3D']
          // Count only Night draws so the temporal resolve can replace the previous sky.
          const draws = stage.quality3D() > 1 ? 32 : 1
          let frames = 0
          await read(() => stage.look3D().atmosphere === 'night' && ++frames >= draws)
        })
        const [night] = await measure(page, [1])
        expect(night!.mean).toBeGreaterThanOrEqual(0.12)
        expect(night!.mean).toBeLessThan(day!.mean)
        expect(night!.poolRatio).toBeGreaterThanOrEqual(1.3)
        return
      }
      if (name === 'modern') {
        await open('modern')
        const level = backend === 'webgpu' ? 3 : 1
        expect(await quality(level)).toBe(level)
        async function walkTo(progress: 0 | 1) {
          await tap('Walk')
          await page.waitForFunction(
            (end) => (globalThis as Browser)['__automata'].state().game.progress === end,
            progress,
          )
        }
        // The terrace wall and watchman in the opening Bay view.
        textured(await measure(page, [8, 60001]))
        await walkTo(1)
        await tap('Mood')
        await tap('Mood')
        const [floor, wall, bulb, figure] = await measure(page, [1, 5, 2000, 60001], 'lamps')
        expect(floor!.mean).toBeGreaterThanOrEqual(0.12)
        expect(floor!.warm).toBeGreaterThan(100)
        expect(wall!.mean).toBeGreaterThan(0.015)
        expect(figure!.mean).toBeGreaterThan(0.065)
        expect(bulb!.clipped).toBeLessThan(0.05)
        await tap('Mood')
        await tap('Mood')
        await tap('Mood')
        const view = (station: string) =>
          expect(page.getByRole('group', { name: 'View: ' + station, exact: true })).toBeVisible()
        await view('2 · Weather')
        await tap('Walk')
        await view('Bay')
        await walkTo(1)
        await walkTo(0)
        await view('Pool')
        await tap('Walk')
        await view('Box')
        // Shaded floor, vertical corner and sunlit wall base.
        const box = await measure(page, [2002, 9, 3], 'day', [
          [8, 3, 'y'],
          [8, 9, 'x'],
          [9, 3, 'y'],
        ])
        textured(box)
        const [floorJoin, corner, base] = box[0]!.differences
        expect(floorJoin!).toBeGreaterThan(4)
        expect(corner!).toBeGreaterThan(3)
        expect(base!).toBeLessThan(16)
        if (level !== 1) expect(await quality(1)).toBe(1)
        const low = level === 1 ? box : await measure(page, [9], 'day', [[8, 9, 'x']])
        expect(low[0]!.corner.rows).toBeGreaterThan(150)
        expect(low[0]!.corner.peak).toBeLessThanOrEqual(1.5)
        return
      }
      async function check(look: string) {
        await open(look)
        const day = []
        const ironHood = 1069
        const ironShaft = 1090
        for (const level of levels) {
          // oxlint-disable-next-line no-await-in-loop -- reconfigure the same scene between measurements
          expect(await quality(level)).toBe(level)
          const ids = name === 'orbit' ? [60001, 1, 3000, 3001, 3002] : [60001, 60002, 1, 14, 18, 26]
          if (name === 'looks' && look === 'vintage') ids.push(ironHood)
          // Use the same lit frame for surface detail, Day parity and the contact comparison.
          // oxlint-disable-next-line no-await-in-loop
          const rows = await measure(page, ids, 'contact', name !== 'orbit' && look === 'modern' ? [[5, 1, 'y']] : [])
          for (const base of rows.filter((row) => row.id >= 60001)) {
            expect(base.samples).toBeGreaterThan(2)
            expect(base.darkening, look + ' ' + level + ' ' + base.id).toBeGreaterThanOrEqual(0.15)
          }
          if (name === 'orbit' && look === 'modern') {
            expect(rows[0]!.mean).toBeGreaterThan(1.5 * rows[1]!.mean)
            expect(rows[0]!.mean).toBeGreaterThan(0.08)
            const turn = (yaw: number) =>
              page.evaluate((angle) => {
                ;(globalThis as Browser)['__automata3D'].camera.yaw = angle
              }, yaw)
            // oxlint-disable-next-line no-await-in-loop -- sample the same quality at both angles
            await turn(45)
            // oxlint-disable-next-line no-await-in-loop
            const angled = await measure(page, ids, 'day', [
              [1, 3, 'x'],
              [6, 10, 'x'],
            ])
            // oxlint-disable-next-line no-await-in-loop
            await turn(0)
            for (const joint of angled[1]!.differences) expect(Math.abs(joint)).toBeLessThan(3)
            for (const crown of [...rows.slice(2), ...angled.slice(2)]) {
              expect(crown.mean).toBeGreaterThan(0.04)
              expect(crown.mean).toBeLessThan(0.1)
              expect(crown.green).toBeGreaterThan(20)
              expect(crown.crushed, 'near-black fraction for crown ' + crown.id).toBeLessThan(level === 3 ? 0.01 : 0.04)
            }
          }
          if (name !== 'orbit') {
            const patches = rows.filter((row) => row.id < 60001 && row.id !== ironHood)
            if (name === 'looks' && look === 'vintage') expect(rows.at(-1)!.mean).toBeLessThan(0.25)
            if (look === 'modern') {
              textured(patches)
              expect(Math.abs(patches[0]!.differences[0]!)).toBeLessThan(3)
            }
            day.push(patches)
          }
        }
        if (name === 'looks') {
          await tap('Sky')
          if (look === 'vintage') {
            const [paving, shaft, hood] = await measure(page, [1, ironShaft, ironHood])
            expect(paving!.luma).toBeGreaterThan(0)
            expect(hood!.mean).toBeLessThan(0.25)
            for (const iron of [shaft!, hood!]) {
              expect(iron.count).toBeGreaterThan(0)
              expect(iron.luma / paving!.luma, 'Dusk iron ' + iron.id).toBeLessThanOrEqual(1.1)
            }
          }
          await tap('Sky')
          const owners = look === 'vintage' ? [1, ironHood] : [1]
          const [night, nightHood] = await measure(page, owners, look === 'modern' ? 'lamps' : 'day')
          expect(night!.mean).toBeGreaterThanOrEqual(0.12)
          expect(night!.mean).toBeLessThan(day.at(-1)![0]!.mean)
          if (look === 'vintage') expect(nightHood!.mean).toBeLessThan(0.25)
          else {
            expect(night!.warm).toBeGreaterThan(100)
            expect(night!.poolRatio).toBeGreaterThanOrEqual(1.3)
          }
          await tap('Sky')
          const [rain, rainHood] = await measure(page, owners)
          expect(rain!.mean).toBeGreaterThanOrEqual(0.12)
          if (look === 'vintage') {
            expect(rain!.mean).toBeLessThan(day.at(-1)![0]!.mean)
            expect(rainHood!.mean).toBeLessThan(0.25)
          }
        }
        return day
      }
      const vintage = await check('vintage')
      const modern = await check('modern')
      if (name === 'looks')
        modern.forEach((rows, i) =>
          rows.forEach((row, j) => {
            expect(Math.abs(row.lightness - vintage[i]![j]!.lightness), 'owner ' + row.id).toBeLessThanOrEqual(15)
          }),
        )
    })
  }
}
