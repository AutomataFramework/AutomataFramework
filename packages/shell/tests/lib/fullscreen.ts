import type { Page } from '@playwright/test'

export async function required(page: Page, mode: 'allow' | 'deny' | 'unavailable' | 'inside' = 'allow') {
  await page.route('**/automata.json', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), fullscreen: 'required' } })
  })
  await page.addInitScript((how) => {
    let target: Element | null | undefined = how === 'inside' ? undefined : null
    const change = (element: Element | null) => {
      target = element
      document.dispatchEvent(new Event('fullscreenchange'))
    }
    Object.defineProperties(document, {
      fullscreenEnabled: { value: how !== 'unavailable' },
      webkitFullscreenEnabled: { value: false },
      fullscreenElement: { get: () => (target === undefined ? document.documentElement : target) },
      exitFullscreen: { value: async () => change(null) },
    })
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      value: async function (this: HTMLElement) {
        if (how === 'deny') throw new Error('Denied')
        change(this)
      },
    })
  }, mode)
}
export const leave = (page: Page) => page.evaluate(() => document.exitFullscreen())
