import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import type { WalkPage } from './page.ts'
import { body, fixture } from './engines.ts'

test('a page imports the same walk bytes as Node and Bun', async ({ page }) => {
  const content = await bundle(resolve(import.meta.dirname, 'page.ts'))
  await page.route('https://walk.test/**', (route) =>
    route.request().url().endsWith('.glb')
      ? route.fulfill({ body: body() })
      : route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('https://walk.test/')
  await page.addScriptTag({ type: 'module', content })
  await page.waitForFunction(() => typeof (window as typeof window & Partial<WalkPage>).importWalk === 'function')
  const result = await page.evaluate(() => (window as typeof window & WalkPage).importWalk('/body.glb'))
  expect(readFileSync(fixture).equals(Uint8Array.from(result))).toBe(true)
})
