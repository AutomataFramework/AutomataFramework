import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../../core/tests/lib/render-page.ts'
import type * as Checks from './weather-snow-board.ts'

test.use({ launchOptions: renderLaunchOptions() })
const shaders = JSON.parse(readFileSync('tests/characterization/shaders-m4b-1-weather.snap', 'utf8')) as string[]
const fixture = new URL('./weather-snow-board.ts', import.meta.url)
for (const api of ['webgpu', 'webgl2'] as const)
  for (const lighting of ['physical', 'retro', 'painted'] as const)
    test(
      api + ' ' + lighting + ' switches weather layers and freezes falling and drifting snow',
      async ({ page }, info) => {
        test.setTimeout(300000)
        const errors = await openRenderPage(page, fixture)
        const board = await run<typeof Checks, typeof lighting>(page, lighting, api)
        const prefix = api + '-' + lighting
        const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('board')
        mkdirSync(directory, { recursive: true })
        writeFileSync(
          join(directory, prefix + '.json'),
          JSON.stringify(board.results.map(({ png: _png, ...row }) => row)),
        )
        writeFileSync(join(directory, prefix + '-shaders.json'), JSON.stringify(board.shaders))
        for (const row of board.results)
          writeFileSync(
            join(directory, [api, row.lighting, row.mode].join('-') + '.png'),
            Buffer.from(row.png, 'base64'),
          )
        expect(errors).toEqual([])
        expect(board.problems).toEqual([])
        expect(board.api).toBe(api)
        const expected = shaders.filter((line) => {
          if (!line.startsWith(api + ' | ')) return false
          if (line.includes(' | weather sheets | ')) return true
          if (line.includes(' | PAINTED | ')) return lighting === 'painted'
          return line.includes(' | ' + lighting.toUpperCase() + ' | ')
        })
        expect(board.shaders).toEqual(expected)
        expect(board.results).toHaveLength(25)
        const find = (mode: string) => board.results.find((row) => row.lighting === lighting && row.mode === mode)!
        const hash = (mode: string) => find(mode).presented
        expect(hash('off'), lighting).toBe(hash('zero'))
        expect(hash('off'), lighting).toBe(hash('clear'))
        expect(hash('rain'), lighting).toBe(hash('explicit'))
        expect(hash('wet'), lighting).toBe(hash('rain'))
        for (const mode of ['dry', 'rain-disabled', 'wetness-disabled']) expect(hash(mode), lighting).toBe(hash('off'))
        for (const mode of ['sky', 'fog', 'clouds']) expect(hash(mode), lighting).not.toBe(hash('gradient'))
        expect(hash('wet'), lighting).not.toBe(hash('off'))
        expect(hash('dry'), lighting).not.toBe(hash('rain'))
        expect(hash('drops'), lighting).not.toBe(hash('dry'))
        expect(hash('buildup'), lighting).not.toBe(hash('off'))
        expect(find('wet').shelterChanged, lighting).toBe(0)
        expect(find('buildup').shelter, lighting).toBe(find('off').shelter)
        expect(hash('bare'), lighting).toBe(hash('off'))
        for (const mode of ['buildup', 'drift', 'flakes'])
          expect(hash(mode), lighting + mode).not.toBe(hash('crystals'))
        // A vertical sun leaves glints alone. A low sun facing the viewer lights many more facets.
        expect(hash('glints'), lighting).not.toBe(hash('overhead'))
        const light = (on: string, off: string) => find(on).mean - find(off).mean
        expect(light('crystals', 'buildup'), lighting).toBeGreaterThan(light('glints', 'overhead'))
        expect(find('crystals').cards).toBe(0)
        expect(find('storm').cards).toBeGreaterThanOrEqual(3)
        expect(hash('later'), lighting).not.toBe(hash('storm'))
        expect(hash('frozen'), lighting).toBe(hash('still'))
        expect(hash('still'), lighting).toBe(hash('storm'))
      },
    )
