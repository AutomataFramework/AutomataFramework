import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { buildCapsule, buildCapsuleReplay } from '../../../../scripts/preview.ts'
import { start } from '../../camera/start.ts'
import type { CourseReplay } from './course-replay.ts'

type Browser = typeof globalThis & {
  replayCourse: CourseReplay
  __automata3D: { position(): { x: number; y: number }; rendererName3D(): string }
}
test.use({
  browserName: 'chromium',
  hasTouch: true,
  launchOptions: chromium3DLaunchOptions(),
})
for (const backend of ['webgl2', 'webgpu'])
  test('PHY-41 walk and jump by stick and replay the capsule course on ' + backend, async ({ page }, info) => {
    test.setTimeout(150000)
    const folder = info.outputPath('capsule')
    await buildCapsule(folder)
    if (backend === 'webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.route('http://localhost/capsule/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(9) || 'index.html') }),
    )
    await page.goto('http://localhost/capsule/')
    await start(page)
    expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].rendererName3D())).toBe(backend)
    const visible = await page.evaluate(() => {
      const view = window.visualViewport!
      return [...document.querySelectorAll('button')].every((button) => {
        const bounds = button.getBoundingClientRect()
        return bounds.left >= view.offsetLeft && bounds.right <= view.offsetLeft + view.width
      })
    })
    expect(visible).toBe(true)
    const stick = page.locator('button.pad.stick')
    const box = await stick.boundingBox()
    const touch = await page.context().newCDPSession(page)
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }],
    })
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: box!.x + box!.width * 0.92, y: box!.y + box!.height / 2 }],
    })
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position().x > 3.5)
    await expect(page.getByRole('group', { name: 'Capsule: Walk' })).toBeVisible()
    await info.attach('walk', { body: await page.screenshot(), contentType: 'image/png' })
    await page.keyboard.down('Space')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position().y > 0.9)
    await expect(page.getByRole('group', { name: 'Capsule: Jump' })).toBeVisible()
    await info.attach('jump', { body: await page.screenshot(), contentType: 'image/png' })
    await page.keyboard.up('Space')
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.keyboard.down('d')
    await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position().x > 10)
    await page.keyboard.up('d')
    await info.attach('stairs', { body: await page.screenshot(), contentType: 'image/png' })
    await page.addScriptTag({
      type: 'module',
      content: await buildCapsuleReplay(),
    })
    await page.waitForFunction(() => typeof (globalThis as Browser).replayCourse === 'function')
    const result = await page.evaluate(() => (globalThis as Browser).replayCourse())
    expect(result.walking.x).toBeGreaterThan(3.5)
    expect(result.groundedMark).toBeUndefined()
    expect(result.ringVisible).toBe(true)
    expect(result.jumping.y).toBeGreaterThan(2)
    expect(result.mark?.x).toBeCloseTo(result.jumping.x)
    expect(result.mark?.z).toBeCloseTo(result.jumping.z)
    expect(result.mark?.y).toBeCloseTo(0)
    expect(result.finish.x).toBeGreaterThan(10)
    expect(result.same).toBe(true)
  })
