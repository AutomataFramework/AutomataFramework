import { expect, test, type Page } from '@playwright/test'
import { openRenderPage, renderLaunchOptions, run } from '../../lib/render-page.ts'
import type * as Checks from './programs-page.ts'

test.use({ launchOptions: renderLaunchOptions() })
type ProgramChecks = typeof Checks
const open = (page: Page) => openRenderPage(page, new URL('./programs-page.ts', import.meta.url))

for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' translucent rain leaves only uncovered sky in destination alpha', async ({ page }) => {
    const errors = await open(page)
    expect(await run<ProgramChecks, 'overSky'>(page, 'overSky', api)).toEqual([64, 0, 191, 191])
    expect(errors).toEqual([])
  })

  test(
    api + ': warming skips stale names and rejects a broken shader even when compilation resolves',
    async ({ page }) => {
      const errors = await open(page)
      const warnings: string[] = []
      page.on('console', (line) => {
        if (line.type() === 'warning' && line.text().startsWith('Skipping pipeline')) warnings.push(line.text())
      })
      const { message, inputError, ...result } = await run<ProgramChecks, 'warm'>(page, 'warm', api)
      expect(inputError).toContain('has no input "absent"')
      expect(result).toEqual({ built: 1, progress: [0.25, 0.5, 0.75, 1], seen: ['current'] })
      expect(warnings).toEqual(['gone', 'smoke', 'amount'].map((name) => expect.stringContaining(name)))
      expect(message).toContain(
        `The shader "planted" did not build on ${api}. Choice: SPARKS, levels 4. Targets: rgba8unorm. Geometry: card.`,
      )
      expect(message).toContain('missingValue')
      expect(errors).toEqual([])
    },
  )

  test(api + ': a broken shader fails every build of its text, and the next good one builds', async ({ page }) => {
    const errors = await open(page)
    const { messages, ...result } = await run<ProgramChecks, 'build'>(page, 'build', api)
    expect(messages).toHaveLength(5)
    for (const message of messages) expect(message).toMatch(/missingValue/)
    expect(messages.map((message) => message.split('\n')[0])).toEqual([
      `The shader "first" did not build on ${api}. Choice: SPARKS, levels 4. Targets: rgba8unorm, depth24plus. Geometry: card.`,
      `The shader "second" did not build on ${api}. Choice: levels 4. Targets: rgba8unorm. Geometry: card.`,
      `The shader "third" did not build on ${api}. Choice: levels 4. Targets: rgba8unorm. Geometry: card.`,
      `The shader "first" did not build on ${api}. Choice: levels 4. Targets: rgba8unorm. Geometry: card.`,
      `The shader "first" did not build on ${api}. Choice: levels 4. Targets: rgba8unorm. Geometry: card.`,
    ])
    expect(result).toEqual({ lines: [], errors: [true, true, false], ready: [false, true], seen: ['good'] })
    expect(errors).toEqual([])
  })

  test(api + ': a broken draw beside a good one is one console error, in each of 24 runs', async ({ page }) => {
    const errors = await open(page)
    for (let index = 0; index < 24; index++) {
      // oxlint-disable-next-line no-await-in-loop -- one renderer at a time, so a late line cannot reach another run
      const { lines, error, ...result } = await run<ProgramChecks, 'draw'>(page, 'draw', api)
      expect(lines, 'run ' + index).toHaveLength(1)
      expect(lines[0]).toMatch(
        new RegExp(`^The shader "bad" did not build on ${api}. Choice: levels 4. .*missingValue`, 's'),
      )
      expect(error).toMatch(/missingValue/)
      expect(result).toEqual({
        thrown: 'nothing was thrown',
        good: undefined,
        // The broken thing is hidden, and the good one is drawn.
        pixels: [
          [0, 0, 0, 0],
          [255, 128, 0, 255],
        ],
        seen: ['good'],
      })
    }
    expect(errors).toEqual([])
  })

  test(api + ': a broken draw leaves the good build beside it alone', async ({ page }) => {
    const errors = await open(page)
    const { built, lines, bad, good } = await run<ProgramChecks, 'drawBesideBuild'>(page, 'drawBesideBuild', api)
    expect(built).toBe(true)
    expect(good).toBeUndefined()
    expect(bad).toMatch(/"bad" did not build.*missingValue/s)
    expect(lines).toHaveLength(1)
    expect(errors).toEqual([])
  })

  test(api + ': a wrong choice, name or input is an error that lists the right ones', async ({ page }) => {
    const errors = await open(page)
    const { messages, ...result } = await run<ProgramChecks, 'mistakes'>(page, 'mistakes', api)
    const [thrown] = messages.splice(5, 1)
    expect(thrown).toMatch(new RegExp(`^The shader "thrower" did not build on ${api}.*the table is empty`, 's'))
    expect(messages).toEqual([
      'The shader "tinted" has no feature "GLOW". It has: SHINE.',
      'The shader "tinted" has no parameter "depth". It has: levels.',
      'The shader "tinted" has no input "shine". It has: tint.',
      'Two shaders are named "tinted".',
      'No shader is named "gone". Known shaders: tinted, thrower.',
      '"crate" does not give "tint", which the program "tinted | levels=4 | blend none | cull none | depth test | depth write" reads.',
      'The input "tint" takes 4 numbers and got 3.',
      '"crate" gives "shade", which the program "tinted | levels=4 | blend none | cull none | depth test | depth write" does not read. It reads: tint.',
    ])
    expect(result).toEqual({
      lines: [],
      pixel: [0, 255, 0, 255],
      equal: [true, true, true],
      key: 'tinted | levels=4 | blend none | cull none | depth test | depth write',
    })
    expect(errors).toEqual([])
  })

  test(api + ': each drawn thing keeps its own inputs, and an extra output reaches its target', async ({ page }) => {
    const errors = await open(page)
    expect(await run<ProgramChecks, 'outputs'>(page, 'outputs', api)).toEqual({
      left: [255, 0, 0, 255],
      right: [0, 0, 255, 255],
      glow: [51, 102, 0, 255],
    })
    expect(errors).toEqual([])
  })
}

test('webgpu without float32-blendable: a blend that the device cannot do fails, and the same text builds with none', async ({
  page,
}) => {
  const errors = await open(page)
  const { messages, lines, text, equal, ready } = await run<ProgramChecks, 'missingFeature'>(
    page,
    'missingFeature',
    'webgpu',
  )
  const [first, second, third, fourth] = messages
  expect(first).toMatch(/^The shader "blended" did not build on webgpu.*rgba32float.*blend/is)
  expect(second).toBe('nothing was thrown')
  expect(third).toBe(first)
  expect(fourth).toBe('nothing was thrown')
  expect(text?.fragment).toBeTruthy()
  expect(equal).toBe(true)
  expect(ready).toBe(true)
  expect(lines).toEqual([])
  expect(errors).toEqual([])
})
