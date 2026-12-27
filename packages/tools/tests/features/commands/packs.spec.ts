import { buildFigure } from '../../../../../scripts/preview.ts'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { cli, mcp, templateGame, toolNames } from '../../lib/tools.ts'

test('RST-90 a pack can navigate, evaluate, take a picture and close its page', async () => {
  const cwd = templateGame()
  try {
    const modules = join(cwd, 'node_modules')
    const folder = join(modules, '@automataframework/world-builder/dist')
    mkdirSync(folder, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../node_modules/zod'), join(modules, 'zod'), 'junction')
    writeFileSync(
      join(folder, 'index.js'),
      `import { z } from 'zod'
      export const commands = [{
        name: 'inspect', tool: 'inspect_frames', summary: 'Inspect a page.', input: z.object({}),
        async run(input, io) {
          const page = await io.browser()
          try {
            await page.goto('data:text/html,<title>Yard</title>')
            const title = await page.evaluate(() => document.title)
            const bytes = await page.screenshot()
            io.say(title + ' ' + String.fromCharCode(...bytes.slice(1, 4)))
            return { ok: true, value: null }
          } finally {
            await page.close()
          }
        },
      }]`,
    )
    expect(await cli(cwd, ['inspect'], process.env)).toEqual({ code: 0, said: 'Yard PNG' })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('RST-12 and RST-90 the installed inspection pack saves repeatable native station pictures and reports', async () => {
  const cwd = templateGame()
  try {
    const packages = join(cwd, 'node_modules/@automataframework')
    mkdirSync(packages, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(packages, 'world-builder'), 'junction')
    const route = join(cwd, 'dist/figure')
    mkdirSync(route, { recursive: true })
    writeFileSync(
      join(route, 'index.html'),
      `<script>
      let frame = 0
      let ready = false
      globalThis.__automata = {
        get ready() {
          requestAnimationFrame(() => { ready = true })
          return ready
        }
      }
      globalThis.__automata3D = { inspect: {
        stations(id) {
          if (!ready) throw Error('Inspection started before the first frame')
          return id === 'hero' ? ['front','back'].map(station => ({station,look:'vintage'})) : []
        },
        async render({station,look,offset,layers}) {
          if (look !== 'vintage' || offset !== Math.max(0,frame % 60 - 29) || layers !== (frame % 60 === 0))
            throw Error('Wrong camera sequence')
          frame++
          const width = 512, height = 288, size = width * height
          const pixels = new Uint8Array(size * 4), wide = station === 'back'
          const ownerIds = wide ? new Uint16Array(size) : new Uint8Array(size)
          const owners = Array(wide ? 258 : 2).fill('sky')
          owners[owners.length - 1] = 'hero'
          pixels.fill(255,offset * 4,offset * 4 + 4)
          ownerIds[offset] = owners.length - 1
          return {width,height,pixels,layers: layers && {
            owners,figure:'hero',background:new Uint8Array(size*4),ownerIds,depth:new Uint8Array(size),
            lights:1,triangles:station === 'front' ? 21 : 30,drawCalls:2,
          }}
        }
      }}
    </script>`,
    )
    expect(await toolNames(cwd)).toEqual(expect.arrayContaining(['inspect_frames', 'inspect_compare']))
    expect((await cli(cwd, ['--help'])).said).toContain('inspect compare')
    const first = await cli(cwd, ['inspect', 'hero', '--route', '/figure/', '--output', 'first'], process.env)
    expect(first, first.said).toEqual({ code: 0, said: 'Saved front/vintage, back/vintage in first.' })
    const second = await mcp(cwd, 'inspect_frames', { id: 'hero', route: '/figure/', output: 'second' }, process.env)
    expect(second.error, second.said).toBe(false)
    const size = 512 * 288
    for (const station of ['front', 'back']) {
      const read = (file: string) => {
        const path = join(station, 'vintage', file)
        const bytes = readFileSync(join(cwd, 'first', path))
        expect(bytes.equals(readFileSync(join(cwd, 'second', path)))).toBe(true)
        return bytes
      }
      for (const [file, scale] of [
        ['native.png', 1],
        ['upscaled.png', 3],
      ] as const) {
        const bytes = read(file)
        expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
        expect(bytes.readUInt32BE(16)).toBe(512 * scale)
        expect(bytes.readUInt32BE(20)).toBe(288 * scale)
      }
      const histogram = Array<number>(256).fill(0)
      histogram[0] = size - 1
      histogram[255] = 1
      expect(JSON.parse(read('inspect.json').toString())).toEqual({
        station,
        look: 'vintage',
        width: 512,
        height: 288,
        scale: 3,
        picture: expect.any(String),
        histogram,
        bands: { dark: (size - 1) / size, mid: 0, light: 1 / size },
        distinctColours: 2,
        paletteColours: 1,
        paletteShare: 1 / size,
        ownerShares: { sky: (size - 1) / size, hero: 1 / size },
        silhouetteContrast: 1,
        blackShare: (size - 1) / size,
        whiteShare: 1 / size,
        depth: { near: 1, middle: 0, far: 0 },
        lights: 1,
        triangles: station === 'front' ? 21 : 30,
        drawCalls: 2,
        flicker: { still: 0, slide: 0 },
      })
    }
    expect(await cli(cwd, ['inspect', 'compare', 'first', 'second'])).toEqual({ code: 0, said: 'No changes.' })
    expect((await mcp(cwd, 'inspect_compare', { a: 'first/front/vintage', b: 'first/back/vintage' })).said).toContain(
      'triangles changed from 21 to 30',
    )
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('RST-12 the built figure example produces identical pictures and measurements twice', async () => {
  test.setTimeout(600000)
  const cwd = templateGame()
  try {
    const packages = join(cwd, 'node_modules/@automataframework')
    mkdirSync(packages, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(packages, 'world-builder'), 'junction')
    await buildFigure(join(cwd, 'dist/figure'))
    async function capture(output: string) {
      const result = await cli(cwd, ['inspect', '--route', '/figure/', '--output', output], process.env)
      expect(result.code, result.said).toBe(0)
    }
    await capture('first')
    await capture('second')
    for (const station of ['duo-front', 'duo-angle', 'face-hands', 'compare']) {
      for (const look of ['mesh', 'splat']) {
        const read = (file: string) => {
          const path = join(station, look, file)
          const first = readFileSync(join(cwd, 'first', path))
          expect(first.equals(readFileSync(join(cwd, 'second', path))), path).toBe(true)
          return first
        }
        for (const [file, scale] of [
          ['native.png', 1],
          ['upscaled.png', 3],
        ] as const) {
          const png = read(file)
          expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
          expect(png.readUInt32BE(16)).toBe(512 * scale)
          expect(png.readUInt32BE(20)).toBe(288 * scale)
        }
        const report = JSON.parse(read('inspect.json').toString())
        expect(report).toMatchObject({
          station,
          look,
          width: 512,
          height: 288,
          scale: 3,
          flicker: { still: 0, slide: expect.any(Number) },
        })
        expect(report.histogram).toHaveLength(256)
        expect(report.ownerShares.left).toBeGreaterThan(0)
        for (const field of [
          'bands',
          'distinctColours',
          'paletteColours',
          'paletteShare',
          'silhouetteContrast',
          'blackShare',
          'whiteShare',
          'depth',
          'lights',
          'triangles',
          'drawCalls',
          'picture',
        ])
          expect(report).toHaveProperty(field)
      }
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('RST-81 WebP and progressive JPEG record browser versions and check exact bytes', async ({ page }) => {
  const cwd = templateGame()
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../../world-builder'), join(modules, 'world-builder'), 'junction')
    mkdirSync(join(cwd, 'intake'), { recursive: true })
    const webp = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 16
      const context = canvas.getContext('2d')!
      context.fillStyle = '#804020'
      context.fillRect(0, 0, 16, 16)
      return canvas.toDataURL('image/webp').split(',')[1]!
    })
    // A 16 by 16 solid RGB swatch encoded with progressive scans.
    const jpg =
      '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wgARCAAQABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUAQEAAAAAAAAAAAAAAAAAAAAE/9oADAMBAAIQAxAAAAGMBv8A/8QAFBABAAAAAAAAAAAAAAAAAAAAIP/aAAgBAQABBQIf/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAIP/aAAgBAQAGPwIf/8QAFBABAAAAAAAAAAAAAAAAAAAAIP/aAAgBAQABPyEf/9oADAMBAAIAAwAAABD3/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPxB//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAIP/aAAgBAQABPxAf/9k='
    for (const [id, data] of Object.entries({ webp, jpg })) {
      const file = 'intake/swatch.' + id
      writeFileSync(join(cwd, file), Buffer.from(data, 'base64'))
      // oxlint-disable-next-line no-await-in-loop -- both preparations update the same clearance ledger
      const result = await mcp(
        cwd,
        'asset_prepare',
        { file, id, class: 'albedo', origin: 'made by hand', clearance: '2026-12-20 I may ship it.' },
        process.env,
      )
      expect(result.error, result.said).toBe(false)
      const folder = join(cwd, 'public/textures', id)
      const manifest = JSON.parse(readFileSync(join(folder, 'albedo.manifest.json'), 'utf8'))
      expect(manifest.platformDecode).toMatch(/^\d+\./)
      expect(manifest.outputs).toHaveLength(2)
    }
    const checked = await cli(cwd, ['check'])
    expect(checked.code, checked.said).toBe(0)
    writeFileSync(join(cwd, 'public/textures/webp/webp.albedo.png'), 'changed')
    expect((await cli(cwd, ['check'])).code).toBe(1)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
