import { expect, test } from 'bun:test'
import { bundle } from '../../../tests/lib/bundle.ts'
import { catalog } from '../src/entries/catalog.ts'

test('a game importing life leaves every other extension out', async () => {
  const code = await bundle('@automataframework/extensions/life')
  expect(code).toMatch(/name: ["']life["']/)
  const all = await bundle('@automataframework/extensions/catalog')
  for (const { name } of catalog) {
    expect(all).toMatch(new RegExp(`name: ["']${name}["']`))
    if (name !== 'life') expect(code).not.toMatch(new RegExp(`name: ["']${name}["']`))
  }
})
