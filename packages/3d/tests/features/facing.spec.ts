import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'

type Yard = { turn: typeof import('../fixtures/camera-yard/browser.ts').turn }

test('CAM-59 the host follows the last shot through a turn', async ({ page }) => {
  await page.route('http://localhost/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('http://localhost/')
  await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await page.addScriptTag({
    content: await bundle(join(import.meta.dirname, '../fixtures/camera-yard/browser.ts')),
    type: 'module',
  })
  await page.waitForFunction(() => window['__automata3D'] && 'turn' in window['__automata3D'])
  const turns = [0, 45, 90, 170, -170, -90]
  const shots = await page.evaluate((angles) => {
    const yard = window['__automata3D'] as Window['__automata3D'] & Yard
    return angles.map((angle) => yard.turn(angle))
  }, turns)
  expect(shots.map((shot) => shot.yaw)).toEqual(turns)
  for (const { yaw, facing } of shots) {
    expect(facing?.position2D).toEqual({ x: 3, y: -7 })
    expect(Math.abs(facing!.degrees - yaw)).toBeLessThan(1)
  }
})
