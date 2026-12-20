import type { Page } from '@playwright/test'

export async function orientation(page: Page, way = 'landscape', fullscreen?: 'required') {
  await page.route('**/automata.json', async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      json: { ...(await response.json()), orientations: way, grows: 'none', ...(fullscreen && { fullscreen }) },
    })
  })
  await page.addInitScript((granted) => {
    const device = Object.assign(new EventTarget(), {
      type: 'landscape-primary',
      calls: [] as string[],
      granted,
      async lock(name: string) {
        this.calls.push(name)
        if (!this.granted) throw new Error('Refused')
      },
      unlock() {
        this.calls.push('unlock')
      },
    })
    Object.defineProperty(screen, 'orientation', { value: device })
  }, !fullscreen)
}
export const hold = (page: Page, way: string) =>
  page.evaluate((value) => {
    Object.assign(screen.orientation, { type: value + '-primary' })
    screen.orientation.dispatchEvent(new Event('change'))
  }, way)
