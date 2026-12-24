import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../../../tests/lib/bundle.ts'

test('checkProject checks content in a page without Node', async ({ page }) => {
  const code = await bundle(fileURLToPath(new URL('../../../src/index.ts', import.meta.url)))
  expect(code).not.toMatch(/(?:from\s*|import\s*\()(['"])node:/)
  await page.route('http://project.test/**', (route) =>
    route.request().url().endsWith('.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Project check</title>' }),
  )
  await page.goto('http://project.test/')
  const result = await page.evaluate(async () => {
    const { checkProject, coreKinds, projectKinds, firstUid } = await import(`${'/core.js'}`)
    const manifest = {
      format: 2,
      id: 'game',
      uid: firstUid('manifest', 'game'),
      name: 'Game',
      size: [320, 180],
      languages: ['en'],
      start: 'play',
      content: [],
      assets: [],
    }
    const files = new Map([['automata.json', manifest]])
    const kinds = projectKinds(coreKinds)
    const clean = checkProject(files, kinds)
    manifest.size = [0, 0]
    return [clean, checkProject(files, kinds)]
  })
  expect(result[0]).toEqual([])
  expect(result[1]).toContainEqual(expect.objectContaining({ file: 'automata.json', path: ['size', 0] }))
})
