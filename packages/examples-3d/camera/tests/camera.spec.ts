import { expect, test } from '@playwright/test'
import { journey, openExample, options, padButton } from '../browser.ts'
test.use(options)
test.describe('wide arm sweeps behind both rows of occluders', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (location.pathname === '/camera/') history.replaceState(null, '', '?shoulder=wide')
    })
  })
  test('RST-13, RST-34, RST-67, RST-68 walk past props in camera', async ({ page }, info) =>
    journey('camera', page, info))
  test('RST-13, RST-34 walk past trees on WebGPU in camera', async ({ page }, info) =>
    journey('camera', page, info, 'webgpu'))
})
test('RST-99: camera hides unbound hints but keeps Drag in Controls', async ({ page }, info) => {
  const errors = await openExample('camera', page, info)
  const banner = page.locator('.automata-controls-banner')
  const line = banner.locator('.slide[aria-current=true] .line')
  async function check(slide: string) {
    await expect(banner).toHaveAttribute('data-slide', slide)
    await expect(line).toContainText('Walk')
    await expect(line).not.toContainText(/Drag|–/)
  }
  await page.keyboard.press('Shift')
  await check('desk')
  await padButton(page, 11)
  await check('pad')
  await padButton(page, -1)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Settings', exact: true }).press('Enter')
  await page.getByRole('button', { name: 'Controls', exact: true }).press('Enter')
  const drag = page.locator('.bind').filter({ hasText: 'Drag' })
  await expect(drag.locator('.key')).toHaveText('–')
  expect(errors).toEqual([])
})
