import { type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const script = execFileSync(
  'bun',
  ['build', join(import.meta.dirname, '../fixtures/blockout/browser.ts'), '--target=browser'],
  { maxBuffer: 10000000 },
)
export async function open(page: Page, backend: 'webgpu' | 'webgl2' | 'none') {
  await page.route('http://localhost/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body{margin:0;height:100vh}</style>' }),
  )
  await page.goto('http://localhost/')
  await page.evaluate((choice) => {
    if (choice !== 'webgpu') Object.defineProperty(navigator, 'gpu', { value: undefined })
    if (choice === 'none') Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null })
    if (choice === 'webgl2')
      WebGL2RenderingContext.prototype.getExtension = () => {
        throw new Error('Unexpected extension')
      }
  }, backend)
  await page.addScriptTag({ content: script.toString(), type: 'module' })
  await page.waitForFunction(() => !!window.blockout)
}
