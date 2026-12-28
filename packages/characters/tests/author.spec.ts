import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { bundle } from '../../../tests/lib/bundle.ts'
import { projectBytes, suppliedBytes, expected } from './figure-input.ts'
import type { run } from './author-page.ts'

function encode(files: Record<string, Uint8Array>) {
  return Object.fromEntries(Object.entries(files).map(([path, bytes]) => [path, Buffer.from(bytes).toString('base64')]))
}

test('author both supplied figures in memory without Node', async ({ page }) => {
  test.setTimeout(180_000)
  const messages: string[] = []
  const errors: string[] = []
  page.on('console', (message) => messages.push(message.text()))
  page.on('pageerror', (error) => errors.push(error.message))
  const content = await bundle(resolve(import.meta.dirname, 'author-page.ts'))
  await page.addScriptTag({ type: 'module', content })
  await page.waitForFunction(() => typeof (globalThis as typeof globalThis & { run?: typeof run }).run === 'function')
  const result = await page.evaluate(
    (input) => {
      if ('Buffer' in globalThis || 'process' in globalThis) throw Error('Unexpected Node globals')
      return (globalThis as typeof globalThis & { run: typeof run }).run(input)
    },
    { project: encode(projectBytes), supplied: encode(suppliedBytes) },
  )
  expect(messages).toEqual([])
  expect(errors).toEqual([])
  expect(result).toEqual({ lines: ['Authored watchman.', 'Authored keeper.'], hashes: expected })
})
