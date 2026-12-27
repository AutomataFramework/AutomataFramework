import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { statue } from '../features/splat-surface/statue.ts'
import { palette, referenceLook, samples } from '../lib/reference-looks.ts'
import type { looks } from '../features/look/browser.ts'
declare global {
  interface Window {
    looks: typeof looks
  }
}
let built: Promise<string> | undefined
const { goldens } = JSON.parse(readFileSync('tests/characterization/frames-m4a-0.snap', 'utf8'))
const decode = (data: string) => Uint8Array.from(Buffer.from(data, 'base64')).buffer
test.use({
  isMobile: false,
  deviceScaleFactor: 2,
  launchOptions: chromium3DLaunchOptions(),
})
function golden(pixels: Uint8Array, width: number) {
  const indexes = new Map(palette.map((rgb, index) => [rgb.join(), index.toString(16).padStart(2, '0')]))
  let text = ''
  for (let i = 0; i < pixels.length; i += 4) {
    const pair = indexes.get(pixels.subarray(i, i + 3).join())
    if (!pair) throw new Error('Pixel outside the palette at ' + i / 4)
    text += pair
    if ((i / 4 + 1) % width === 0) text += '\n'
  }
  return text
}
test('3D-27 to 3D-32 looks agree on both backends', async ({ context }) => {
  let previous: number[][] | undefined
  async function check(backend: string) {
    const page = await context.newPage()
    await page.route('http://localhost/**', (route) =>
      route.request().url().endsWith('.glb')
        ? route.fulfill({ body: statue() })
        : route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"></body>' }),
    )
    await page.goto('http://localhost/')
    if (backend === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({
      type: 'module',
      content: await (built ??= bundle(join(import.meta.dirname, '../features/look/browser.ts'))),
    })
    await page.waitForFunction(() => !!window.looks)
    const result = await page.evaluate(() => window.looks.compare())
    const targets = {
      ...samples(),
      depth: new Float32Array(result.depth),
      owner: new Uint16Array(result.owner),
      colour: new Uint8Array(result.colour),
    }
    expect(result.frames).toEqual([true, false].map((plain) => Array.from(referenceLook(targets, plain, 1, 10))))
    if (previous) expect(result.frames).toEqual(previous)
    previous = result.frames
    async function render(name?: string, front = false, width = 320, height = 180) {
      const frame = await page.evaluate((args) => window.looks.render(...args), [name, front, width, height] as const)
      expect(frame.backend).toBe(backend)
      const pixels = new Uint8Array(decode(frame.pixels))
      const expected = referenceLook(
        {
          ...frame,
          colour: new Uint8Array(decode(frame.colour)),
          depth: new Float32Array(decode(frame.depth)),
          owner: new Uint16Array(decode(frame.owner)),
        },
        name === 'plain' || name === 'test-look',
        1,
        10,
      )
      expect(pixels.findIndex((value, i) => value !== expected[i])).toBe(-1)
      if (process.env.LOOK_SHOTS)
        await page.locator('canvas').screenshot({
          path: join(
            process.env.LOOK_SHOTS,
            [backend, name ?? 'default', front ? 'crate' : 'statue', width].join('-') + '.png',
          ),
        })
      return { frame, pixels }
    }
    const mixed = await page.evaluate(() => window.looks.render('automata', false, 320, 180, true))
    const owners = new Uint16Array(decode(mixed.owner))
    const colours = new Uint8Array(decode(mixed.colour))
    const output = new Uint8Array(decode(mixed.pixels))
    const interior = (label: number) =>
      owners.findIndex(
        (owner, i) => owner === label && [i - 1, i + 1, i - 320, i + 320].every((j) => owners[j] === owner),
      )
    const mesh = interior(98),
      splat = interior(82)
    expect(mesh).toBeGreaterThan(0)
    expect(splat).toBeGreaterThan(0)
    for (const bytes of [colours, output])
      expect(bytes.slice(mesh * 4, mesh * 4 + 4)).toEqual(bytes.slice(splat * 4, splat * 4 + 4))
    const outlined = new Set<number>()
    for (const [i, owner] of owners.entries()) {
      if (owner !== 0) continue
      for (const neighbour of [i - 1, i + 1, i - 320, i + 320]) {
        const label = owners[neighbour]
        if (label === 98 || label === 82) {
          outlined.add(label)
          expect(Array.from(output.slice(neighbour * 4, neighbour * 4 + 3))).toEqual(palette[0]!)
        }
      }
    }
    expect(outlined.size).toBe(2)
    const plain = await render('plain')
    expect((await render('test-look')).frame.pixels === plain.frame.pixels).toBe(true)
    const plainCrate = await render('plain', true)
    for (const [name, sample] of [
      ['statue', plain],
      ['crate', plainCrate],
    ] as const)
      expect(createHash('sha256').update(sample.pixels).digest('hex')).toBe(goldens['plain/' + name].frame)
    const initial = await render()
    expect(initial.frame.pixels === plain.frame.pixels).toBe(false)
    async function checkGolden(front: boolean) {
      const { frame, pixels } = await render('automata', front)
      if (!front) expect(frame.pixels === initial.frame.pixels).toBe(true)
      const file = join(import.meta.dirname, '../goldens', front ? 'crate.txt' : 'statue.txt')
      const actual = golden(pixels, frame.width)
      expect(actual === readFileSync(file, 'utf8')).toBe(true)
    }
    await checkGolden(false)
    await checkGolden(true)
    async function profile(width: number, height: number, cell: number) {
      await page.setViewportSize({ width, height })
      const { frame } = await render('automata', false, width, height)
      expect((frame.css * frame.ratio) / frame.width).toBeCloseTo(cell)
    }
    await profile(360, 640, 2)
    await profile(768, 1024, 3)
    await profile(1280, 720, 6)
    await expect(render('missing')).rejects.toThrow(
      'automata.json asks for the look "missing", but the game did not hand it in. Pass it to module3D({ looks: [...] }).',
    )
    await page.close()
  }
  await check('webgl2')
  await check('webgpu')
})
