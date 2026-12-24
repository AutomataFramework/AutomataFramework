import type { JSHandle, Page } from '@playwright/test'
import type { Plugin } from 'rolldown'
import { bundle } from '../../tests/lib/bundle.ts'

/** Opens an empty page on a secure address, which WebGPU needs. */
export async function openShaderPage(page: Page) {
  await page.route('https://shaders.test/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('https://shaders.test/')
}

/** Bundles a file and gives its exports, as they live in the page. */
export async function loadShaders<Module>(page: Page, file: string, plugins: Plugin[] = []) {
  const code = await bundle(file, undefined, plugins)
  const module = await page.evaluateHandle(async (text) => {
    const address = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }))
    try {
      return await import(address)
    } finally {
      URL.revokeObjectURL(address)
    }
  }, code)
  return module as unknown as JSHandle<Module>
}
