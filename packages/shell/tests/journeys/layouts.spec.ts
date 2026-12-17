// Step 4, criteria 8 to 10: a controls file lists ready-made layouts, the Controls screen flips through them with a
// preview of their keys, and "Use this layout" gives player 1 its keys, held across a reload. Easier taps Jump on.
import type { Page } from '@playwright/test'
import {
  changeFile,
  expect,
  keptSettings,
  open,
  openSection,
  ownCopy,
  padPress,
  padStandIn,
  players,
  reopened,
  screenIs,
  sixButtons,
  test,
} from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const ticks = (page: Page, n: number): Promise<void> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) => page.waitForFunction(([f, m]) => window['__automata'].state().tick >= f + m, [from, n] as const))
    .then(() => undefined)
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const picker = (page: Page) => page.locator('.automata-shell .layouts')

/** The three layouts: the file's own keys, the same game on letters, and Easier (Jump tapped on, a jump early). */
const layouts = [
  { id: 'normal', says: 'normalSays' },
  {
    id: 'letters',
    label: 'letterKeys',
    says: 'letterKeysSays',
    keys: { move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], jump: ['KeyJ'] },
  },
  { id: 'easier', label: 'easier', says: 'easierSays', tap: ['jump'], early: { jump: 0.2 } },
]

/**
 * A copy of the test game whose controls file lists the layouts. Its Controls screen holds the picker already, in the
 * "Ready-made layouts" drop-down, which shows once there is a layout to pick (step 8).
 */
async function withLayouts(built: string) {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'config/controls.json', (file) => ({ ...file, layouts }))
  return copy
}

async function toControls(page: Page): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['skip', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
  await openSection(page, 'Ready-made layouts', (await isTouch(page)) ? 'touch' : undefined)
}

test('8, 9: the picker flips the layouts with a preview, and "Use this layout" gives player 1 its keys, after a reload too', async ({
  page,
  served,
}) => {
  const copy = await withLayouts(served.built)
  try {
    changeFile(copy.dir, 'config/controls.json', (file) => ({ ...file, actions: sixButtons }))
    await open(page, copy.url)
    test.skip(await isTouch(page), 'keys are walked on the computer; the phone has its own test')
    await toControls(page)
    await expect(picker(page)).toContainText('Normal')
    await expect(picker(page).locator('.preview').getByText('Shift', { exact: true })).toBeVisible()
    await expect(picker(page).getByRole('button', { name: 'In use' })).toBeDisabled()
    await expect(picker(page).locator('.dot')).toHaveCount(3)
    await picker(page).getByRole('button', { name: 'Next layout' }).click()
    await expect(picker(page)).toContainText('Letter keys')
    await expect(picker(page)).toContainText('Walk with W, A, S and D; jump with J.')
    await expect(picker(page).locator('.preview')).toContainText('J')
    // Left and right flip it while the focus is on an arrow.
    await page.keyboard.press('ArrowRight')
    await expect(picker(page)).toContainText('Easier')
    await page.keyboard.press('ArrowLeft')
    await expect(picker(page)).toContainText('Letter keys')
    // By keys, so the caps go on showing keys.
    await picker(page).getByRole('button', { name: 'Use this layout' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.controls-status')).toHaveText('Now using Letter keys.')
    await openSection(page, 'Your keys', 'keys')
    await expect(page.getByRole('button', { name: 'Jump: J' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Run: Shift', exact: true })).toHaveText('Shift')
    await page.reload()
    await reopened(page)
    expect((await keptSettings(page).then((all) => all.layout)) as string).toBe('letters')
    await send(page, 'skip')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    const before = (await players(page))[0]?.x ?? 0
    await page.keyboard.down('KeyD')
    await ticks(page, 20)
    await page.keyboard.up('KeyD')
    expect(((await players(page))[0]?.x ?? 0) - before).toBeGreaterThan(20)
  } finally {
    await copy.close()
  }
})

test('10: under Easier one press of Space keeps Jump on and the next turns it off', async ({ page, served }) => {
  const copy = await withLayouts(served.built)
  try {
    await open(page, copy.url)
    test.skip(await isTouch(page), 'keys are walked on the computer')
    await toControls(page)
    await picker(page).getByRole('button', { name: 'Previous layout' }).click()
    await expect(picker(page)).toContainText('Easier')
    await picker(page).getByRole('button', { name: 'Use this layout' }).click()
    await send(page, 'back')
    await send(page, 'back')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await page.keyboard.press('Space')
    const on = (await players(page))[0]?.jumping ?? 0
    await ticks(page, 20)
    expect(((await players(page))[0]?.jumping ?? 0) - on).toBeGreaterThan(15)
    await page.keyboard.press('Space')
    await ticks(page, 2)
    const off = (await players(page))[0]?.jumping ?? 0
    await ticks(page, 20)
    expect((await players(page))[0]?.jumping ?? 0).toBe(off)
  } finally {
    await copy.close()
  }
})

test('8: on a phone with no keys the picker leaves out the layout that only changes keys, and shows no key caps', async ({
  page,
  served,
}) => {
  const copy = await withLayouts(served.built)
  try {
    await open(page, copy.url)
    test.skip(!(await isTouch(page)), 'a touch screen with no keys')
    await toControls(page)
    await expect(picker(page).locator('.dot')).toHaveCount(2)
    await picker(page).getByRole('button', { name: 'Next layout' }).tap()
    await expect(picker(page)).toContainText('Easier')
    await expect(picker(page).locator('.preview .key')).toHaveCount(0)
    const arrows = await picker(page).getByRole('button', { name: 'Next layout' }).boundingBox()
    expect(arrows?.width).toBeGreaterThanOrEqual(44)
    expect(arrows?.height).toBeGreaterThanOrEqual(44)
    // The arrows sit at the two ends of the picker's row, with the name in the middle between them.
    const ends = await picker(page).evaluate((box) => {
      const row = (box.querySelector('.step') as HTMLElement).parentElement as HTMLElement
      const [first, last] = [row.firstElementChild, row.lastElementChild].map((one) => one!.getBoundingClientRect())
      const whole = row.getBoundingClientRect()
      return { left: Math.round(first!.left - whole.left), right: Math.round(whole.right - last!.right) }
    })
    expect(ends).toEqual({ left: 0, right: 0 })
  } finally {
    await copy.close()
  }
})

test("8: once a pad was used the preview names the pad's inputs, as the strip does", async ({ page, served }) => {
  const copy = await withLayouts(served.built)
  try {
    await padStandIn(page)
    await open(page, copy.url)
    test.skip(await isTouch(page), 'the pad is walked on the computer')
    await toControls(page)
    await expect(picker(page).locator('.preview')).toContainText('Space')
    // The d-pad moves the focus on the screen; it is a pad press all the same.
    await padPress(page, 13)
    await openSection(page, 'Your buttons', 'pad')
    await expect(page.getByRole('button', { name: 'Jump: Pad 1' })).toBeVisible()
    await openSection(page, 'Ready-made layouts', 'pad')
    const preview = picker(page).locator('.preview')
    await expect(preview).toContainText('Left stick')
    await expect(preview).toContainText('A')
    await expect(preview).not.toContainText('Space')
  } finally {
    await copy.close()
  }
})

test('9, 4: "Use this layout" says so on the line, by touch too, and by keys the focus stays on a part in sight', async ({
  page,
  served,
}) => {
  const copy = await withLayouts(served.built)
  try {
    await open(page, copy.url)
    await toControls(page)
    const next = picker(page).getByRole('button', { name: 'Next layout' })
    const use = picker(page).getByRole('button', { name: 'Use this layout' })
    if (await isTouch(page)) {
      await next.tap()
      await use.tap()
      await expect(page.locator('.controls-status')).toHaveText('Now using Easier.')
      return
    }
    await next.click()
    await use.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.controls-status')).toHaveText('Now using Letter keys.')
    // A few frames on, once the button reads "In use".
    await expect(use).toHaveCount(0)
    await page.waitForTimeout(300)
    const focused = await page.evaluate(() => {
      const part = document.activeElement as HTMLElement | null
      const box = part?.getBoundingClientRect()
      return {
        tag: part?.tagName,
        seen: box !== undefined && box.width > 0 && box.height > 0,
        body: part === document.body,
      }
    })
    expect(focused).toEqual({ tag: 'BUTTON', seen: true, body: false })
  } finally {
    await copy.close()
  }
})
