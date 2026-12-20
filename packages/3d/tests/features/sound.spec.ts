import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

declare global {
  interface Window {
    checkSound3D: typeof import('./frame-hooks/browser.ts').checkSound3D
  }
}

let built: Promise<string> | undefined
const code = () => (built ??= bundle(join(import.meta.dirname, 'frame-hooks/browser.ts')))

test('CAM-50 to CAM-52 the last camera drives stereo, listener overrides and elevated marks', async ({ page }) => {
  await page.route('http://localhost/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('http://localhost/')
  await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await page.addScriptTag({ content: await code(), type: 'module' })
  await page.waitForFunction(() => !!window.checkSound3D)
  const { listeners, front, back } = await page.evaluate(() => window.checkSound3D())
  expect(listeners.map((listener) => listener?.position3D.x)).toEqual([2, 9, 2])
  expect(listeners.map((listener) => listener?.forward3D.z)).toEqual([-1, 0, -1])
  expect(front.left).toBeLessThan(0)
  expect(front.right).toBeGreaterThan(0)
  expect(back.left).toBeGreaterThan(0)
  expect(back.right).toBeLessThan(0)
  for (const frame of [front, back]) {
    expect(frame.savedLeft).toBeCloseTo(frame.left, 5)
    expect(frame.savedRight).toBeCloseTo(frame.right, 5)
  }
  expect(front.lift).toBe('below')
  expect(front.mark).toEqual({ x: 200, y: 300, name: 'bell, above', tag: true })
})
