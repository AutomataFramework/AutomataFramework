import { automataBase } from '@automataframework/base-figures'
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bundle } from '../../../tests/lib/bundle.ts'
test('RST-36 compare the 240-tick walk with Object.is', async ({ page }) => {
  const content = await bundle(resolve(import.meta.dirname, 'motion-page.ts'))
  await page.addScriptTag({ type: 'module', content })
  await page.waitForFunction(
    () => typeof (globalThis as typeof globalThis & { compare?: unknown }).compare === 'function',
  )
  const bytes = readFileSync(new URL('../../base-figures/' + automataBase[0].asset.path, import.meta.url))
  expect(
    await page.evaluate(
      (data) => (globalThis as typeof globalThis & { compare(data: string): boolean }).compare(data),
      bytes.toString('base64'),
    ),
  ).toBe(true)
})
