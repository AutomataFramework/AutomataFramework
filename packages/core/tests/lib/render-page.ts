import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import { limitExtensions } from '../../../../tests/lib/three-extensions.ts'

/**
 * On Linux both backends run on SwiftShader. Elsewhere WebGPU takes the graphics chip unless AUTOMATA_GPU says
 * `software`, and WebGL2 takes SwiftShader unless it says `hardware`.
 */
export function renderLaunchOptions(gpu = process.env.AUTOMATA_GPU) {
  const options = chromium3DLaunchOptions()
  // The full Chromium of Playwright, because its headless shell has no graphics chip.
  if (gpu === 'hardware') return { args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'], channel: 'chromium' }
  if (gpu === 'software')
    return { ...options, args: [...options.args, '--use-webgpu-adapter=swiftshader'], channel: 'chromium' }
  return options
}

const bundles = new Map<string, Promise<string>>()
/** Opens a page with the functions of one file as the global `checks`, and keeps the errors that it writes. */
export async function openRenderPage(page: Page, file: URL, hidden?: Parameters<typeof limitExtensions>[1]) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push('uncaught: ' + error.message))
  await limitExtensions(page, hidden)
  if (!bundles.has(file.href)) bundles.set(file.href, bundle(fileURLToPath(file)))
  const body = await bundles.get(file.href)!
  // WebGPU needs a secure page.
  await page.route('https://render.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>render</title><script type="module">globalThis.checks = await import("./page.js")</script>',
    }),
  )
  await page.route('https://render.test/page.js', (route) => route.fulfill({ contentType: 'text/javascript', body }))
  await page.goto('https://render.test/')
  await page.waitForFunction(() => 'checks' in globalThis)
  return errors
}
/** Runs one of the page's functions. */
export function run<Checks, Name extends keyof Checks & string>(page: Page, name: Name, api: 'webgpu' | 'webgl2') {
  return page.evaluate(
    ([key, backend]) => {
      const { checks } = globalThis as unknown as { checks: Record<string, (api: string) => unknown> }
      return checks[key!]!(backend!)
    },
    [name, api],
  ) as Promise<Checks[Name] extends (...args: never) => infer Result ? Awaited<Result> : never>
}
