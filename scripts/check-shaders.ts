import assert from 'node:assert/strict'
import { chromium, type Page } from '@playwright/test'
import { bundle } from '../tests/lib/bundle.ts'
import { chromium3DLaunchOptions } from '../tests/lib/chromium-3d.ts'
import type { check } from './shaders/compile.ts'
import { shaderSources } from './shaders/locations.ts'

async function compile(page: Page, plant?: { file: string; token: string }) {
  const { plugin, locate, unmark } = shaderSources(plant)
  async function run(trace: boolean) {
    const code = await bundle('scripts/shaders/compile.ts', undefined, [plugin(trace)])
    return page.evaluate(
      async (input) => {
        const url = URL.createObjectURL(new Blob([input.code], { type: 'text/javascript' }))
        try {
          const module: { check: typeof check } = await import(url)
          return await module.check(input.trace)
        } finally {
          URL.revokeObjectURL(url)
        }
      },
      { code, trace },
    )
  }

  const { links, pipelines, failures, sources } = await run(false)
  if (failures.length) {
    const marked = await run(true)
    for (const [index, source] of sources.entries())
      assert.equal(unmark(marked.sources[index]!), source, 'Trace changed shader ' + index)
    const diagnostics = new Set<string>()
    for (const { language, index, line, column, message } of failures) {
      const source = sources[index]!
      const token = /'([^']+)'/.exec(message)?.[1] ?? ''
      const position = column ?? (source.split('\n')[line - 1]?.indexOf(token) ?? 0) + 1
      const location = locate(marked.sources[index]!, line, position)
      diagnostics.add(`${location ?? 'program ' + index + ':' + line} ${language} ${message}`)
    }
    throw Error([...diagnostics].join('\n'))
  }
  console.log(`Compiled ${pipelines} WebGPU pipelines and linked ${links} WebGL2 programs`)
}

const browser = await chromium.launch(chromium3DLaunchOptions())
try {
  const page = await browser.newPage()
  await page.route('https://shaders.test/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('https://shaders.test/')
  await compile(page)
  // Plant a bad identifier in each shared fog function before composition, without editing the checkout.
  const file = 'packages/modern-3d/src/features/height-fog/fog.ts'
  await assert.rejects(compile(page, { file, token: 'let optical=' }), {
    message: /height-fog\/fog\.ts:7 WGSL .*missingShaderValue/,
  })
  await assert.rejects(compile(page, { file, token: 'float optical=' }), {
    message: /height-fog\/fog\.ts:14 GLSL .*missingShaderValue/,
  })
  console.log('Broken WGSL and GLSL both failed at their source lines')
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
} finally {
  await browser.close()
}
