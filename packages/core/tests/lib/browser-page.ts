import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

// One module keeps the simulation, its effect keys and the browser's drains together.
let entry: Promise<string> | undefined
export async function openCorePage(page: Page): Promise<void> {
  const body = await (entry ??= bundle(fileURLToPath(new URL('./browser-entry.ts', import.meta.url))))
  await page.route('http://core.test/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>core</title><body></body>' }),
  )
  await page.route('http://core.test/core.js', (route) => route.fulfill({ contentType: 'text/javascript', body }))
  await page.goto('http://core.test/')
}
