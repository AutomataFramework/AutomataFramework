import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { travel } from '../features/navigation/route.ts'

test('M4B.7e hash matches every tick through four links and a ladder detour', async ({ page }) => {
  const content = await bundle(resolve(import.meta.dirname, '../features/navigation/route.ts'))
  const observed = await page.evaluate(async (source) => {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    try {
      const route: typeof import('../features/navigation/route.ts') = await import(url)
      return [route.travel({}, true), route.travel({ refuse: ['ladder'] }, true)]
    } finally {
      URL.revokeObjectURL(url)
    }
  }, content)
  expect(observed).toEqual([travel({}, false), travel({ refuse: ['ladder'] }, false)])
})
