import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { bundle } from '../../../tests/lib/bundle.ts'
import { projectBytes, suppliedBytes, expected } from './figure-input.ts'
import type { run } from './author-page.ts'

function encode(files: Record<string, Uint8Array>) {
  return Object.fromEntries(Object.entries(files).map(([path, bytes]) => [path, Buffer.from(bytes).toString('base64')]))
}

test('author both supplied figures in memory without Node', async ({ page }) => {
  const content = await bundle(resolve(import.meta.dirname, 'author-page.ts'))
  await page.addScriptTag({ type: 'module', content })
  const result = await page.evaluate(
    (input) => {
      if ('Buffer' in globalThis || 'process' in globalThis) throw Error('Unexpected Node globals')
      return (globalThis as typeof globalThis & { run: typeof run }).run(input)
    },
    { project: encode(projectBytes), supplied: encode(suppliedBytes) },
  )
  expect(result).toEqual({ lines: ['Authored watchman.', 'Authored keeper.'], hashes: expected })
})
