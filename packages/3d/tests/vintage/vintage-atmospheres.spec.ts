import { type RetroSettings } from '../../src/look-engine/grid/settings.ts'
import { lantern } from '../../src/light/lamps.ts'
import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { bundle } from '../../../../tests/lib/bundle.ts'
import type { skyScreen } from './environment-browser.ts'
import { test, expect, type BrowserContext } from '@playwright/test'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { courtyard } from './courtyard.ts'
import { resurrect64 } from '../../../world-builder/src/index.ts'
import type { NodeTrace } from '../../src/render-graph/types.ts'
import type { Studio } from './browser.ts'
declare global {
  interface Window {
    skyScreen: typeof skyScreen
    setupVintage(mode: 'mesh', variant: 'dusk'): Promise<Studio>
    studio: Studio
  }
}
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
type Options = Partial<Pick<RetroSettings, 'edges' | 'grade' | 'lessMotion' | 'bloom' | 'pointLights'>> & {
  atmosphere?: string
  timeSeconds?: number
  offset?: number
  wide?: boolean
  ambientOcclusion?: 'off' | 'half'
}
function expectGraph(trace: readonly NodeTrace[], ambient: boolean, finish: boolean, contacts: boolean) {
  expect(trace).toMatchObject([
    { node: 'shadow', skipped: false },
    { node: 'forward', skipped: false },
    ...(ambient ? [{ node: 'ambient-occlusion', skipped: false }] : []),
    ...(finish ? [{ node: 'finish', skipped: false }] : []),
    { node: 'late-cards', skipped: true, reason: 'no late draw', passes: 0, draws: 0, triangles: 0 },
    { node: 'screen', skipped: false },
    ...(contacts ? [{ node: 'contact-shadows', skipped: true }] : []),
  ])
}
async function session(context: BrowserContext, kind: string) {
  const { open, owners } = await courtyard(context)
  const page = await open(kind)
  const selected = await page.evaluate(async () => {
    history.replaceState(null, '', '?look=vintage')
    window.studio = await window.setupVintage('mesh', 'dusk')
    // The courtyard calibration uses the three-node graph, before High adds ambient occlusion.
    window.studio.stage.looks!.setQuality('medium')
    window.studio.stage.setLook3D({ atmosphere: 'vintage-dusk' })
    return window.studio.backend.name
  })
  expect(selected).toBe(kind)
  async function frame(name: string, options: Options = {}) {
    const folder = process.env.VINTAGE_SHOTS
    const result = await page.evaluate(
      async ({ options: settings, capture }) => {
        const { stage, pipeline, game, state, errors, backend } = window.studio
        const { timeSeconds = 0, offset = 0, wide = false, ...changes } = settings
        const { atmosphere, pointLights, grade, lessMotion, bloom, ambientOcclusion, ...knobs } = changes
        if (lessMotion !== undefined) window.studio.setMotion(lessMotion)
        const levels = structuredClone(stage.look().passes)
        for (const cell of Object.values(levels)) {
          if (bloom !== undefined) cell.bloom = Number(bloom)
          if (ambientOcclusion) cell.ambientOcclusion = ambientOcclusion
        }
        stage.setLook({
          ...knobs,
          passes: levels,
          ...(grade && { filters: [{ id: 'grade', name: 'grade', on: true, settings: grade }] }),
          ...(atmosphere && { atmosphere: 'vintage-' + atmosphere }),
        })
        await pipeline.update({ ...(pointLights && { lamps: pointLights }), time: () => timeSeconds })
        const width = wide ? 1280 : 640,
          height = wide ? 720 : 360
        stage.fit(width, height, { left: offset, top: 0, width, height })
        const nativeHandle = backend.native()
        const targets = new Set<WebGLFramebuffer | null>()
        let passes = 0
        const gl = nativeHandle.kind === 'webgl2' ? nativeHandle.gl : undefined
        const bind = gl?.bindFramebuffer
        if (gl && bind)
          gl.bindFramebuffer = function (point, target) {
            targets.add(target)
            return bind.call(this, point, target)
          }
        const proto = nativeHandle.kind === 'webgpu' ? GPUCommandEncoder.prototype : undefined
        const begin = proto?.beginRenderPass
        if (proto && begin)
          proto.beginRenderPass = function (descriptor) {
            passes++
            return begin.call(this, descriptor)
          }
        try {
          stage.draw(game, state)
        } finally {
          if (gl && bind) gl.bindFramebuffer = bind
          if (proto && begin) proto.beginRenderPass = begin
        }
        const image = capture ? stage.canvas.toDataURL() : ''
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const copy = canvas.getContext('2d')!
        copy.drawImage(stage.canvas, 0, 0)
        const display = copy.getImageData(0, 0, width, height).data
        const native = await stage.readTargets3D()
        const { colour, owner } = native
        const means = [0, 0, 0]
        let wrong = 0,
          halo = 0
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) {
            const i = 4 * (y * width + x),
              j = wide ? 4 * ((y >> 1) * 640 + (x >> 1)) : i
            for (let c = 0; c < 3; c++) {
              means[c]! += display[i + c]!
              if (wide && changes.bloom === false && x > 0 && x < width - 1 && y > 0 && y < height - 1) {
                const right = x % 2 ? 4 : -4,
                  down = y % 2 ? 2560 : -2560
                const base = j + c
                const expected =
                  (9 * colour[base]! +
                    3 * colour[base + right]! +
                    3 * colour[base + down]! +
                    colour[base + right + down]!) /
                  16
                if (Math.abs(display[i + c]! - expected) > 1) wrong++
              }
              if (!wide && c === 0 && owner[i / 4] !== 105 && owner[i / 4] !== 106 && display[i]! > colour[j]! + 10)
                halo++
            }
          }
        const handle = backend.native()
        if (handle.kind === 'webgl2' && handle.gl.getError()) throw Error('WebGL error')
        return {
          active: levels[stage.quality3D() === 3 ? 'high' : stage.quality3D() === 2 ? 'medium' : 'low'],
          edges: stage.look().edges,
          passes: gl ? targets.size : passes,
          graph: stage.trace3D(),
          image,
          means: means.map((v) => v / (width * height)),
          wrong,
          halo,
          still: changes.lessMotion ? new Uint8Array(display.buffer).toBase64() : undefined,
          errors,
          width: native.width,
          height: native.height,
          depth: new Uint8Array(native.depth.buffer).toBase64(),
          colour: colour.toBase64(),
          owner: new Uint8Array(owner.buffer).toBase64(),
        }
      },
      { options, capture: !!folder && !!name },
    )
    expect([result.width, result.height]).toEqual([640, 360])
    expect(result.errors).toEqual([])
    const ambient = result.active.ambientOcclusion !== 'off'
    const finish = result.edges || ambient
    expectGraph(result.graph, ambient, finish, !!result.active.contactShadows)
    expect(result.passes).toBe(5 + Number(ambient) + Number(finish))
    if (folder && name) {
      mkdirSync(folder, { recursive: true })
      writeFileSync(
        join(folder, (kind === 'webgl2' ? '' : 'webgpu-') + name + (options.wide ? '-1280x720' : '-640x360') + '.png'),
        Buffer.from(result.image.split(',')[1]!, 'base64'),
      )
    }
    const colour = Buffer.from(result.colour, 'base64')
    const owner = new Uint16Array(Uint8Array.from(Buffer.from(result.owner, 'base64')).buffer)
    function mean(id?: number) {
      let count = 0,
        red = 0,
        green = 0,
        blue = 0,
        clipped = 0
      owner.forEach((value, i) => {
        if (id !== undefined && value !== id) return
        count++
        red += colour[4 * i]!
        green += colour[4 * i + 1]!
        blue += colour[4 * i + 2]!
        if (colour[4 * i] === 255) clipped++
      })
      return { luma: (0.2126 * red + 0.7152 * green + 0.0722 * blue) / count, warmth: (red - blue) / count, clipped }
    }
    if (folder && name) console.log(kind, name, mean(), mean(owners['yard-floor']))
    return { ...result, colour, owner, mean }
  }
  async function close() {
    const { counts, graph: high } = await page.evaluate(async () => {
      const { stage, game, state, backend, released } = window.studio
      stage.look('plain')
      stage.draw(game, state)
      // Plain owns the built scene after the switch. Check each renderer at the handoff.
      const plain = backend.gpuBytes()
      const vintageReleased = released.at(-1)
      stage.look('vintage')
      stage.looks!.setQuality('high')
      stage.draw(game, state)
      const { owner } = await stage.readTargets3D()
      const reopened = backend.gpuBytes()
      const graph = stage.trace3D()
      stage.release()
      return {
        counts: [vintageReleased, reopened, backend.gpuBytes(), owner.includes(60001), owner.includes(100), plain],
        graph,
      }
    })
    expectGraph(high, true, true, true)
    expect(counts).toEqual([0, expect.any(Number), 0, true, true, expect.any(Number)])
    expect(counts[5]).toBeGreaterThan(0)
    expect(counts[1]).toBeGreaterThan(0)
    await page.close()
  }
  return { frame, close, floor: owners['yard-floor']! }
}
type Frame = Awaited<ReturnType<Awaited<ReturnType<typeof session>>['frame']>>
function membership(frame: Frame, palette: readonly string[]) {
  const allowed = new Set(palette.map((hex) => parseInt(hex.slice(1), 16)))
  return frame.owner.every((_, i) => allowed.has(frame.colour.readUIntBE(i * 4, 3)))
}
function parity(a: Frame, b: Frame) {
  const differences: Record<number, number> = {}
  a.owner.forEach((id, i) => {
    if ([1, -1, 640, -640].some((delta) => a.owner[i + delta] !== id)) return
    if (id !== b.owner[i] || [0, 1, 2].some((c) => Math.abs(a.colour[i * 4 + c]! - b.colour[i * 4 + c]!) > 1))
      differences[id] = (differences[id] ?? 0) + 1
  })
  if (process.env.VINTAGE_SHOTS) console.log(differences)
  return Object.values(differences).reduce((sum, count) => sum + count, 0)
}
test('RST-22, RST-26, RST-89 true colour, silhouettes and bilinear scaling on both backends', async ({ context }) => {
  async function check(kind: string) {
    const { frame, close } = await session(context, kind)
    const dusk = await frame('dusk')
    expect(membership(dusk, resurrect64)).toBe(false)
    expect(dusk.halo).toBeGreaterThan(100)
    const clear = await frame('', { bloom: false, edges: false })
    expect(clear.halo).toBe(0)
    expect(clear.colour.equals(dusk.colour)).toBe(true)
    const large = await frame('dusk', { wide: true, bloom: true })
    expect(large.colour.equals(dusk.colour)).toBe(true)
    const edges = await frame('dusk-edges', { wide: true, edges: true })
    const depth = new Float32Array(Uint8Array.from(Buffer.from(dusk.depth, 'base64')).buffer)
    // Invert the perspective depth of the courtyard camera (near 0.2, far 20).
    const near = 0.2,
      far = 20
    const distance = (i: number) => (near * far) / (far - depth[i]! * (far - near))
    let architecture = 0
    let darkened = 0
    dusk.owner.forEach((id, i) => {
      const here = distance(i)
      const edge = [1, -1, 640, -640].some((offset) => {
        if ((offset === 1 && i % 640 === 639) || (offset === -1 && i % 640 === 0)) return false
        const j = i + offset
        return j >= 0 && j < depth.length && dusk.owner[j] !== id && distance(j) - here > Math.max(0.02, 0.05 * here)
      })
      if (edge && id > 0 && id < 60001) architecture++
      for (const [c, ink] of [16, 15, 32].entries()) {
        const expected = edge ? ink : dusk.colour[4 * i + c]!
        const actual = edges.colour[4 * i + c]!
        if (Math.abs(actual - expected) > 1)
          throw Error('Unexpected silhouette at ' + i + ': ' + actual + ' vs ' + expected)
      }
      if (edge && edges.colour[4 * i]! < dusk.colour[4 * i]!) darkened++
    })
    expect(architecture).toBeGreaterThan(100)
    expect(darkened).toBeGreaterThan(300)
    expect((await frame('', { wide: true, bloom: false, edges: false })).wrong).toBe(0)
    expect(large.means.every((value, i) => Math.abs(dusk.means[i]! - value) <= 1)).toBe(true)
    await close()
    return dusk
  }
  const gl = await check('webgl2')
  const gpu = await check('webgpu')
  expect(parity(gl, gpu)).toBeLessThan(100)
})
for (const kind of ['webgl2', 'webgpu'])
  test('RST-25, RST-47, RST-60, RST-85, RST-114 weather, motion and look switching on ' + kind, async ({ context }) => {
    const { frame, close, floor } = await session(context, kind)
    // The calibrated weather values below were recorded without ambient occlusion.
    const day = await frame('day', { atmosphere: 'day', ambientOcclusion: 'off' })
    await frame('day', { wide: true })
    const dusk = await frame('', { atmosphere: 'dusk' })
    const night = await frame('night', { atmosphere: 'night' })
    await frame('night', { wide: true })
    const fog = await frame('fog', { atmosphere: 'fog', wide: true })
    const rain = await frame('rain', { atmosphere: 'rain', wide: true })
    // Mean and standard deviation of the calibrated courtyard, in 8-bit luma levels.
    for (const [picture, mean, contrast] of [
      [day, 59.52, 30.48],
      [night, 33.01, 28.46],
      [dusk, 59.28, 29.42],
      [fog, 124.99, 26.47],
    ] as const) {
      const actual = picture.mean().luma
      let variance = 0
      const { colour } = picture
      for (let i = 0; i < colour.length; i += 4) {
        const luma = 0.2126 * colour[i]! + 0.7152 * colour[i + 1]! + 0.0722 * colour[i + 2]!
        variance += (luma - actual) ** 2
      }
      expect(Math.abs(actual - mean)).toBeLessThan(1)
      expect(Math.abs(Math.sqrt(variance / picture.owner.length) - contrast)).toBeLessThan(1)
    }
    expect(rain.mean(floor).luma).toBeLessThan(day.mean(floor).luma)
    expect(night.mean(106).luma).toBeGreaterThan(night.mean(100).luma)
    for (const picture of [night, dusk, rain]) expect(picture.mean(100).clipped).toBe(0)
    expect(night.mean().luma).toBeLessThan(rain.mean().luma)
    expect(rain.mean().luma).toBeLessThan(day.mean().luma)
    expect(dusk.mean().luma).toBeLessThan(day.mean().luma)
    expect(fog.mean().luma).toBeGreaterThan(day.mean().luma)
    expect(dusk.mean().warmth).toBeGreaterThan(day.mean().warmth)
    expect(day.mean().warmth).toBeGreaterThan(rain.mean().warmth)
    expect(night.mean().warmth).toBeLessThan(rain.mean().warmth)
    expect(fog.mean().warmth).toBeLessThan(day.mean().warmth)
    const moving = await frame('', { timeSeconds: 0.3 })
    expect(moving.colour.equals(rain.colour)).toBe(false)
    const calm = await frame('', {
      lessMotion: true,
      pointLights: [
        {
          ...lantern({ x: 4, y: 1, z: 1 }, 'none', 1000, 3, [1, 0.6, 0.2]),
          flicker: { amount: 0.6, speed: 1, seed: 0 },
        },
      ],
    })
    const later = await frame('', { timeSeconds: 0.25, lessMotion: true })
    expect(calm.still === later.still).toBe(true)
    expect(calm.colour.equals(later.colour)).toBe(true)
    expect(calm.means).toEqual(later.means)
    const grade = { grain: 0.7, sharpness: 0.4, vignette: 0.5 }
    const graded = await frame('', { grade, lessMotion: false })
    expect(graded.passes).toBe(calm.passes)
    const quiet = await frame('', { grade, lessMotion: true })
    const stillGrade = await frame('', { grade: { ...grade, grain: 0 }, lessMotion: true })
    expect(quiet.colour.equals(stillGrade.colour)).toBe(true)
    expect(quiet.mean().luma).toBeLessThan(calm.mean().luma)
    await close()
  })

for (const kind of ['webgl2', 'webgpu'])
  for (const ambientOcclusion of ['off', 'half'] as const)
    test(
      'RST-89 still and sliding frames in every atmosphere on ' + kind + ' with AO ' + ambientOcclusion,
      async ({ context }) => {
        const { frame, close } = await session(context, kind)
        async function check(atmosphere: string) {
          const first = await frame('', { atmosphere, edges: true, ambientOcclusion })
          const still = await frame('')
          expect(still.colour.equals(first.colour), atmosphere).toBe(true)
          const shifted = await frame('', { offset: 1 })
          // AO rotates its samples in screen space. Track the ink and owner when it runs,
          // and compare every colour byte for the original one-pixel slide without AO.
          function sample(picture: Frame, index: number) {
            if (ambientOcclusion === 'off') return picture.colour.readUInt32BE(index * 4)
            return picture.colour.readUIntBE(index * 4, 3) === 0x100f20 ? 'ink' : picture.owner[index]
          }
          const changed = first.owner.filter((_, i) => i % 640 !== 639 && sample(first, i) !== sample(shifted, i + 1))
          expect(changed.length / (639 * 360), atmosphere).toBeLessThan(0.02)
        }
        await check('day')
        await check('dusk')
        await check('night')
        await check('rain')
        await check('fog')
        await close()
      },
    )

for (const kind of ['webgl2', 'webgpu']) {
  test('Vintage sky stays uniform across each row at different display sizes on ' + kind, async ({ page }) => {
    await page.route('http://localhost/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
    )
    await page.goto('http://localhost/')
    if (kind === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({
      type: 'module',
      content: await bundle(join(import.meta.dirname, 'environment-browser.ts')),
    })
    await page.waitForFunction(() => 'skyScreen' in window)
    async function check(width: number, height: number) {
      const result = await page.evaluate(([across, down]) => window.skyScreen(across, down), [width, height] as const)
      expect(result.kind).toBe(kind)
      expect(result.nonUniformRows).toBe(0)
      expect(result.gradient).toBe(true)
    }
    await check(640, 360)
    await check(1280, 720)
    await check(1537, 865)
    await check(1920, 1080)
  })
}
