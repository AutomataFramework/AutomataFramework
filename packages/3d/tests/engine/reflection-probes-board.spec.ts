import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import { bakeOcclusion } from '../../../world-builder/src/light/occlusion.ts'
import { reflectionRecord, type ProbeInput } from '../../../world-builder/src/light/probes/record.ts'
import { settings } from '../../../world-builder/src/light/trace.ts'
import { slab3D } from '../vintage/hall.ts'
import { readPng } from '../../src/bake/read.ts'
import { material } from '../../src/scene.ts'
import { contentValue } from '@automataframework/core'
import type * as Checks from './reflection-probes-board.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})

const wall = (colour: string) =>
  contentValue(material, {
    format: 1,
    id: 'wall',
    uid: 'uid://fd1rrepl7is12',
    kind: 'material3D',
    colour,
    roughness: 1,
    metallic: 0,
    emissive: '#000000',
    normalStrength: 0,
    opacity: 1,
    repeat: [1, 1],
    maps: {},
  })

function faceStep(png: Buffer, variant: 'box' | 'inner') {
  const { rgb, width } = readPng(png)
  let maximum = 0
  function compare(x: number, y: number, offset: number) {
    const start = (y * width + x) * 3
    for (let channel = start; channel < start + 3; channel++)
      maximum = Math.max(maximum, Math.abs(rgb[channel]! - rgb[channel + offset * 3]!))
  }
  // Follow both legs of the face boundary, avoiding the pillar and the inner box's blue fade.
  for (let y = 212; y <= (variant === 'inner' ? 238 : 332); y++) for (let x = 184; x <= 193; x++) compare(x, y, 1)
  for (let x = 180; x < 320; x++) if (variant === 'box' || x <= 190 || x >= 280) compare(x, 332, width)
  return maximum
}

function bake(mode: 'box' | 'none' | 'inner') {
  const meshes = [slab3D(-15, -10, -4, 30, 20, 0.1, 'green', 1), slab3D(-15, -10, 1, 30, 20, 0.1, 'blue', 2)]
  const { cast } = bakeOcclusion({ meshes })
  const reflectionProbes: NonNullable<ProbeInput['reflectionProbes']> = [
    {
      position3D: { x: -0.5, y: 1.5, z: 0 },
      size3D: { x: 5, y: 6, z: 10 },
      priority: 0,
      faces: 32,
      parallax: mode === 'none' ? 'none' : 'box',
    },
  ]
  if (mode === 'inner')
    reflectionProbes.unshift({
      position3D: { x: -1, y: 1.5, z: 2 },
      size3D: { x: 1.3, y: 5, z: 6 },
      priority: 8,
      faces: 32,
      parallax: 'box',
    })
  const config = settings.parse({
    lamps: [
      { position3D: { x: 0, y: 2, z: 0 }, colour: [200, 200, 200] },
      { position3D: { x: 0, y: 2, z: 3 }, colour: [60, 60, 60] },
    ],
    sunKeys: [{ name: 'day', direction: { x: 0, y: 1, z: 0 }, colour: [0, 0, 0], sky: [0, 0, 0] }],
  })
  const materials = { green: wall('#00ff00'), blue: wall('#0000ff') }
  return reflectionRecord({ reflectionProbes, materials }, meshes, cast, config).toString('base64')
}

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' projects baked reflections and keeps probes on screen misses', async ({ page }, info) => {
    test.setTimeout(240000)
    const errors = await openRenderPage(page, new URL('./reflection-probes-board.ts', import.meta.url))
    const rays = await run<typeof Checks, 'probeRays'>(page, 'probeRays', api)
    expect(rays[0]! / 255).toBeCloseTo(0.75, 2)
    expect(rays.slice(4, 8)).toEqual([0, 255, 0, 255])
    expect(rays[8]! / 255).toBeCloseTo(0.5, 2)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
    mkdirSync(directory, { recursive: true })
    const capture = async (variant: 'box' | 'none' | 'inner') => {
      const {
        results,
        problems,
        api: backend,
      } = await page.evaluate(
        ({ api: backendName, bytes }) =>
          (globalThis as unknown as { checks: typeof Checks }).checks.board(backendName, bytes),
        { api, bytes: bake(variant) },
      )
      expect(backend).toBe(api)
      expect(problems).toEqual([])
      for (const row of results) {
        expect(row.orphaned).toEqual([])
        const name = [api, 'probes', row.lighting, variant, row.mode].join('-')
        const png = Buffer.from(row.png, 'base64')
        writeFileSync(join(directory, name + '.png'), png)
        if (variant !== 'none' && row.mode !== 'off') expect(faceStep(png, variant), name).toBeLessThanOrEqual(6)
      }
      writeFileSync(
        join(directory, api + '-' + variant + '.json'),
        JSON.stringify(results.map(({ png: _png, ...row }) => row)),
      )
      return results
    }
    const box = await capture('box')
    const none = await capture('none')
    const inner = await capture('inner')
    expect(errors).toEqual([])
    for (const lighting of ['physical', 'retro', 'painted']) {
      const [off, probes, screen] = box.filter((row) => row.lighting === lighting)
      const infinite = none.find((row) => row.lighting === lighting && row.mode === 'probes')!
      const priority = inner.find((row) => row.lighting === lighting && row.mode === 'probes')!
      expect(probes!.glossy.green, lighting).toBeGreaterThan(off!.glossy.green + 10)
      expect(probes!.matte).toEqual(off!.matte)
      expect(probes!.outside).toEqual(infinite.outside)
      expect(probes!.outside).toEqual(screen!.outside)
      if (lighting === 'painted') expect(probes!.outside.blue).toBeGreaterThan(off!.outside.blue)
      else expect(probes!.outside).toEqual(off!.outside)
      expect(probes!.presented).not.toBe(infinite.presented)
      expect(priority.glossy.blue).toBeGreaterThan(probes!.glossy.blue + 10)
      expect(screen!.glossy.red).toBeGreaterThan(probes!.glossy.red + 25)
      expect(screen!.miss.green).toBeGreaterThan(off!.miss.green + 10)
      expect(screen!.miss).toEqual(probes!.miss)
    }
  })
