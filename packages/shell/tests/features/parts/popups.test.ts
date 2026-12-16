import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Row 6-n: the pop-ups are placed by observers when the page changes round them, never by a loop each frame.
test('the pop-ups hold no frame loop', () => {
  const source = readFileSync(join(import.meta.dir, '../../../src/features/parts/Popups.svelte'), 'utf8')
  expect(source).not.toContain('requestAnimationFrame')
  expect(source).toContain('MutationObserver')
  expect(source).toContain('ResizeObserver')
})
