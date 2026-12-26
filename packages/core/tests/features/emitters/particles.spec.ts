import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../../../tests/lib/bundle.ts'
import { sample } from './sample.ts'

test('A-25f browser seeks match the particle bits from Node in 2D and 3D', async ({ page }) => {
  const code = await bundle(fileURLToPath(new URL('./sample.ts', import.meta.url)))
  const source = readFileSync(new URL('../../../../../docs/examples/sparks.json', import.meta.url), 'utf8')
  const actual = await page.evaluate(
    async (input) => {
      const url = URL.createObjectURL(new Blob([input.code], { type: 'text/javascript' }))
      const browser = await import(url)
      return browser.sample(input.source)
    },
    { code, source },
  )
  expect(actual).toBe(sample(source))
})
