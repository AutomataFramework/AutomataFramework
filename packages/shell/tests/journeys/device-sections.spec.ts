// Step 4, criterion 7: a screen's parts can follow the devices the page has: a pad part only once a pad is there, a
// touch part only on a touch screen, a keys part only where there are keys. A part that goes takes the focus with it.
import type { Page } from '@playwright/test'
import {
  changeFile,
  expect,
  frames,
  open,
  openSection,
  ownCopy,
  padPress,
  padStandIn,
  screenIs,
  test,
  unplug,
} from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)

/** A copy of the test game whose Controls screen has a part for each device, each a button. */
async function withSections(built: string) {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'screens/controls-screen.json', (file) => ({
    ...file,
    items: [
      { type: 'button', id: 'pad-part', label: 'hasPad', does: 'nothing-pad', when: 'has-pad' },
      { type: 'button', id: 'touch-part', label: 'hasTouch', does: 'nothing-touch', when: 'has-touch' },
      { type: 'text', words: 'hasKeys', when: 'has-keys' },
      ...(file.items as unknown[]),
    ],
  }))
  return copy
}

async function toControls(page: Page): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['skip', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
}

test('7: a small phone with no pad sees no key caps and no pad part; a computer sees no touch part', async ({
  page,
  served,
}) => {
  const copy = await withSections(served.built)
  try {
    await open(page, copy.url)
    await toControls(page)
    const shell = page.locator('.automata-shell')
    await expect(shell.getByRole('button', { name: 'Controller' })).toHaveCount(0)
    if (await isTouch(page)) {
      await expect(shell.getByRole('button', { name: 'Touch screen' })).toBeVisible()
      if (test.info().project.name === 'small-phone') {
        await expect(shell.locator('.key')).toHaveCount(0)
        await expect(shell.getByText('Keys and mouse')).toHaveCount(0)
      }
    } else {
      await expect(shell.getByRole('button', { name: 'Touch screen' })).toHaveCount(0)
      await expect(shell.getByText('Keys and mouse')).toBeVisible()
      await openSection(page, 'Your keys')
      await expect(shell.locator('.key').first()).toBeVisible()
    }
  } finally {
    await copy.close()
  }
})

test('7: the pad part comes within a second of the pad, goes within a second of it going, and the focus is kept', async ({
  page,
  served,
}) => {
  const copy = await withSections(served.built)
  try {
    await padStandIn(page, false)
    await open(page, copy.url)
    test.skip(await isTouch(page), 'the pad is walked on the computer')
    await toControls(page)
    const part = page.locator('.automata-shell').getByRole('button', { name: 'Controller' })
    await expect(part).toHaveCount(0)
    await unplug(page, false)
    // Y means nothing on a screen: it only makes the page see the pad.
    await padPress(page, 3)
    await expect(part).toBeVisible({ timeout: 1000 })
    await part.focus()
    await unplug(page)
    await expect(part).toHaveCount(0, { timeout: 1000 })
    await frames(page, 3)
    // The focus went with the part: it is on the screen's first part now.
    const first = page.locator('.automata-shell .view .items button').first()
    await expect(first).toBeFocused()
  } finally {
    await copy.close()
  }
})
