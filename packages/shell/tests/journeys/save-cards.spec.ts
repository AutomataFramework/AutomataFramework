// Step 5, the look of the save cards and the saving sign (S5-1c: criteria 5, 6, 7 and 8's look; spec
// `2026-12-08-step-5-saves-design.md`). The saves are stand-in rows written into the browser's storage before the page
// opens, each with a picture drawn on a canvas and its own play time, so the cards can be read without playing first.
// "Save your game" is a screen file a game lists; the test game's own pause file gets it in `saves.spec.ts`, so here a
// copy of the game lists it from the menu and from pause under its own name.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { backBy, expect, framed, frames, open, ownCopy, pressBy, reopened, screenIs, test } from '../lib/fixture.ts'

const old = JSON.parse(
  readFileSync(new URL('../fixtures/saves/test-game-version-1.json', import.meta.url), 'utf8'),
) as Record<string, unknown> & { state: { game: Record<string, unknown> } }
const minute = 60 * 60
const today = Date.now()

type Stand = { slot: string; savedAt: number; stars: number; played?: number; picture?: boolean; version?: number }
/** A save file for one slot: the old fixture's state with its own stars, time, play time and picture. */
const fileOf = (stand: Stand): Record<string, unknown> => ({
  ...old,
  id: `test-game-${stand.slot}`,
  savedAt: stand.savedAt,
  state: { ...old.state, game: { ...old.state.game, score: stand.stars } },
  ...(stand.played === undefined ? {} : { played: stand.played }),
  ...(stand.version === undefined ? {} : { version: stand.version }),
})

/** The four slots of the mockup: Save 2 is newer than the Autosave, and Save 3 is empty. */
const fourSlots: Stand[] = [
  { slot: 'auto', savedAt: today - 60_000, stars: 6, played: 14 * minute, picture: true },
  { slot: '2', savedAt: today - 30_000, stars: 5, played: 65 * minute, picture: true },
  { slot: '1', savedAt: today - 5 * 86_400_000, stars: 2, played: 59 * 60, picture: true },
]

/**
 * Writes the stand-in saves before the page opens. Each picture is drawn on a 160 by 90 canvas as the session draws
 * one (a dark sky, the ground, the square) and kept as JPEG, so it is a real picture core keeps.
 */
async function seed(page: Page, stands: Stand[]): Promise<void> {
  await page.addInitScript(
    ([files, pictured]) => {
      if (sessionStorage.getItem('seeded') === '1') return
      sessionStorage.setItem('seeded', '1')
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 90
      const pen = canvas.getContext('2d')
      for (const [i, file] of files.entries()) {
        if (pen && pictured[i]) {
          pen.fillStyle = '#16203f'
          pen.fillRect(0, 0, 160, 90)
          pen.fillStyle = '#433d3a'
          pen.fillRect(0, 65, 160, 25)
          pen.fillStyle = '#b5a41f'
          pen.fillRect(30 + i * 40, 45, 20, 20)
          file.file['picture'] = canvas.toDataURL('image/jpeg', 0.7)
        }
        localStorage.setItem(`automata:test-game:save:${file.slot}`, JSON.stringify(file.file))
      }
    },
    [stands.map((stand) => ({ slot: stand.slot, file: fileOf(stand) })), stands.map((stand) => stand.picture)] as const,
  )
}

/** A copy of the game whose menu and pause screen open "Save your game" (`does: "save"`) with `save-cards-pick`. */
async function withSaveList(built: string): Promise<{ dir: string; url: string; close(): Promise<void> }> {
  const copy = await ownCopy(built)
  const screen = {
    format: 1,
    id: 'save-cards-pick',
    kind: 'screen',
    title: 'saveYourGame',
    back: true,
    items: [{ type: 'list', from: 'saves', does: 'save', details: [{ label: 'stars', shows: 'game.score' }] }],
  }
  writeFileSync(join(copy.dir, 'screens/save-cards-pick.json'), JSON.stringify(screen))
  const listPath = join(copy.dir, 'automata.json')
  const list = JSON.parse(readFileSync(listPath, 'utf8')) as { content: unknown[] }
  list.content.push({ id: 'save-cards-pick', kind: 'screen', path: 'screens/save-cards-pick.json' })
  writeFileSync(listPath, JSON.stringify(list))
  const flowPath = join(copy.dir, 'screens/flow.json')
  const flow = JSON.parse(readFileSync(flowPath, 'utf8')) as {
    screens: Record<string, { on: Record<string, unknown> }>
  }
  flow.screens['save-cards-pick'] = { screen: 'save-cards-pick', on: {} } as never
  for (const from of ['menu', 'pause']) {
    const state = flow.screens[from]
    if (state) state.on['save-cards-pick'] = 'save-cards-pick'
  }
  writeFileSync(flowPath, JSON.stringify(flow))
  return copy
}

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const way = async (page: Page): Promise<'touch' | 'keys'> =>
  (await page.evaluate(() => 'ontouchstart' in window)) ? 'touch' : 'keys'
const cards = (page: Page) => page.locator('.automata-shell .view button.item.save')
const namesOf = async (page: Page): Promise<string[]> =>
  (await cards(page).allTextContents()).map((text) => text.replace(/\s+/g, ' ').trim())

/** Opens "Your saves" from the menu. */
async function toSaves(page: Page): Promise<void> {
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
}

test('5, 6: "Your saves" lists the Autosave first, each card with its picture, details, play time and time', async ({
  page,
  game,
}) => {
  await seed(page, fourSlots)
  await open(page, game)
  await toSaves(page)
  const names = await namesOf(page)
  // The Autosave is first though Save 2 is newer (owner, D2), then the newest first, then the empty slot.
  expect(names.map((name) => name.split(' ').slice(0, 2).join(' '))).toEqual([
    'Autosave Stars',
    'Save 2',
    'Save 1',
    'Save 3',
  ])
  expect(names[0]).toMatch(/^Autosave Stars 6 · 14 min played Today /)
  expect(names[1]).toMatch(/^Save 2 Stars 5 · 1 h 5 min played Today /)
  expect(names[2]).toMatch(/^Save 1 Stars 2 · Under 1 min played /)
  expect(names[2]).not.toContain('Today')
  expect(names[3]).toBe('Save 3 Empty')
  // The Autosave has the main look; the empty slot cannot be pressed (owner, D6).
  await expect(cards(page).first()).toHaveClass(/primary/)
  await expect(cards(page).nth(3)).toBeDisabled()
  // Each kept card shows its picture as decoration (no words of its own), at 160 by 90; the empty one a dashed box.
  const pictures = page.locator('.automata-shell .view button.item.save img.picture')
  await expect(pictures).toHaveCount(3)
  for (const picture of await pictures.all()) {
    // oxlint-disable-next-line no-await-in-loop -- one picture at a time
    await expect(picture).toHaveAttribute('alt', '')
    // oxlint-disable-next-line no-await-in-loop -- one picture at a time
    const size = await picture.evaluate(async (image: HTMLImageElement) => {
      await image.decode()
      return [image.naturalWidth, image.naturalHeight]
    })
    expect(size).toEqual([160, 90])
  }
  await expect(cards(page).nth(3).locator('.empty-box')).toHaveCount(1)
  // A screen reader reads the card's words, and the bin by its own name; the empty slot has no bin.
  await expect(page.getByRole('button', { name: /^Autosave Stars 6/ })).toHaveCount(1)
  const bins = page.locator('.automata-shell .view button.bin')
  await expect(bins).toHaveCount(3)
  for (const name of ['Delete Autosave', 'Delete Save 2', 'Delete Save 1'])
    // oxlint-disable-next-line no-await-in-loop -- one bin at a time
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1)
  // The opening animation scales the whole screen, including the 48 px delete targets.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  for (const bin of await bins.all()) {
    // oxlint-disable-next-line no-await-in-loop -- one bin at a time
    const box = await bin.boundingBox()
    expect(box?.width).toBeGreaterThanOrEqual(48)
    expect(box?.height).toBeGreaterThanOrEqual(48)
  }
  await test.info().attach('your-saves', { body: await page.screenshot(), contentType: 'image/png' })

  // The words follow a change of language at once.
  await page.evaluate(() => {
    const key = 'automata:test-game:settings'
    const kept = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>
    localStorage.setItem(key, JSON.stringify({ ...kept, language: 'es' }))
  })
  await page.reload()
  await reopened(page)
  await toSaves(page)
  const spanish = await namesOf(page)
  expect(spanish[0]).toMatch(/14 min de juego/)
  expect(spanish[1]).toMatch(/1 h 5 min de juego/)
  expect(spanish[2]).toMatch(/Menos de 1 min de juego/)
})

test('5: a save from a newer version shows the dashed box and says so; an old save shows the box and its tick as play time', async ({
  page,
  game,
}) => {
  await seed(page, [
    { slot: 'auto', savedAt: today, stars: 1 },
    { slot: '1', savedAt: today, stars: 1, version: 999 },
  ])
  await open(page, game)
  await toSaves(page)
  const names = await namesOf(page)
  // A save with no play time of its own reads its tick (31) as the play time (criterion 1).
  expect(names[0]).toMatch(/^Autosave Stars 1 · Under 1 min played Today /)
  expect(names).toContain('Save 1 From a newer version of the game')
  await expect(page.locator('.automata-shell .view button.item.save img')).toHaveCount(0)
  await expect(page.locator('.automata-shell .view .empty-box')).toHaveCount(4)
  // A save from a newer version is kept, so it can be deleted too.
  await expect(page.getByRole('button', { name: 'Delete Save 1', exact: true })).toHaveCount(1)
})

test('13: "Save your game" lists Save 1 to 3 in slot order, never the Autosave, with the main look on the first empty one', async ({
  page,
  served,
}) => {
  const copy = await withSaveList(served.built)
  await seed(page, [...fourSlots, { slot: '3', savedAt: today, stars: 1, version: 999 }])
  await open(page, copy.url)
  await send(page, 'skip')
  await send(page, 'save-cards-pick')
  await screenIs(page, 'save-cards-pick')
  await expect(page.locator('.automata-shell .view h1')).toHaveText('Save your game')
  const names = await namesOf(page)
  expect(names.map((name) => name.split(' ').slice(0, 2).join(' '))).toEqual(['Save 1', 'Save 2', 'Save 3'])
  // Save 3 holds a save from a newer version: it is never written over, so it cannot be pressed.
  expect(names[2]).toBe('Save 3 From a newer version of the game')
  await expect(cards(page).nth(2)).toBeDisabled()
  // No empty slot is left, so the oldest save it may write over (Save 1) has the main look. No bins here.
  await expect(cards(page).first()).toHaveClass(/primary/)
  await expect(page.locator('.automata-shell .view button.bin')).toHaveCount(0)
  await copy.close()
})

/** A save half-written: the page closed while it was being kept. */
const half = (text: string): string => text.slice(0, Math.floor(text.length / 2))

/**
 * Board 2 of step 10's mockup: the Autosave damaged with the save before it kept, Save 1 from a newer version, Save 2 a
 * save that reads, and Save 3 damaged with nothing earlier (step 10, criterion 5).
 */
async function seedDamaged(page: Page): Promise<void> {
  const good = (slot: string, savedAt: number, stars: number): string =>
    JSON.stringify(fileOf({ slot, savedAt, stars }))
  const keys: Record<string, string> = {
    'automata:test-game:save:auto': half(good('auto', today - 10_000, 9)),
    'automata:test-game:save:auto:before': good('auto', today - 120_000, 4),
    'automata:test-game:save:1': JSON.stringify(fileOf({ slot: '1', savedAt: today, stars: 1, version: 999 })),
    'automata:test-game:save:2': good('2', today - 60_000, 5),
    'automata:test-game:save:3': half(good('3', today - 30_000, 7)),
  }
  await page.addInitScript((all) => {
    if (sessionStorage.getItem('seeded') === '1') return
    sessionStorage.setItem('seeded', '1')
    for (const [name, text] of Object.entries(all)) localStorage.setItem(name, text)
  }, keys)
}

test('6: a damaged save says so, apart from a newer one', async ({ page, served }) => {
  const copy = await withSaveList(served.built)
  await seedDamaged(page)
  await open(page, copy.url)
  await toSaves(page)
  // The saves that play come first (the Autosave pinned, by its earlier save's time), then the rest that hold something.
  expect(await namesOf(page)).toEqual([
    'Autosave This save is damaged. An earlier save is kept.',
    expect.stringMatching(/^Save 2 Stars 5 · /),
    'Save 1 From a newer version of the game',
    'Save 3 This save is damaged.',
  ])
  await expect(cards(page).nth(0)).toBeEnabled()
  await expect(cards(page).nth(0)).toHaveClass(/primary/)
  await expect(cards(page).nth(1)).toBeEnabled()
  await expect(cards(page).nth(2)).toBeDisabled()
  await expect(cards(page).nth(3)).toBeDisabled()
  // The damaged and the newer cards show the dashed box, and each card keeps its bin.
  for (const at of [0, 2, 3])
    // oxlint-disable-next-line no-await-in-loop -- one card at a time
    await expect(cards(page).nth(at).locator('.empty-box')).toHaveCount(1)
  for (const name of ['Delete Autosave', 'Delete Save 1', 'Delete Save 2', 'Delete Save 3'])
    // oxlint-disable-next-line no-await-in-loop -- one bin at a time
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1)
  await test.info().attach('your-saves-damaged', { body: await page.screenshot(), contentType: 'image/png' })

  // On "Save your game" a damaged slot can be saved over; a newer one still cannot. The main look is on the damaged
  // slot with nothing earlier: it has no time, so it is the oldest.
  await send(page, 'back')
  await send(page, 'save-cards-pick')
  await screenIs(page, 'save-cards-pick')
  expect(await namesOf(page)).toEqual([
    'Save 1 From a newer version of the game',
    expect.stringMatching(/^Save 2 Stars 5 · /),
    'Save 3 This save is damaged.',
  ])
  await expect(cards(page).nth(0)).toBeDisabled()
  await expect(cards(page).nth(1)).toBeEnabled()
  await expect(cards(page).nth(2)).toBeEnabled()
  await expect(cards(page).nth(2)).toHaveClass(/primary/)
  await test.info().attach('save-your-game-damaged', { body: await page.screenshot(), contentType: 'image/png' })
  await copy.close()
})

type Box = { x: number; y: number; width: number; height: number; name: string }

/** What is wrong with the screen showing (criterion 7): words cut off, parts overlapping, a short card, a squashed picture. */
const layoutProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const problems: string[] = []
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const box = (part: Element): Box => {
      const { x, y, width, height } = part.getBoundingClientRect()
      return { x, y, width, height, name: (part.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) }
    }
    for (const button of document.querySelectorAll('.automata-shell .view button')) {
      const outer = box(button)
      const cut = [...button.querySelectorAll('span, small, img')].some((part) => {
        const inner = box(part)
        return (
          inner.width > 0 &&
          (inner.x < outer.x - 1 ||
            inner.x + inner.width > outer.x + outer.width + 1 ||
            inner.y < outer.y - 1 ||
            inner.y + inner.height > outer.y + outer.height + 1)
        )
      })
      if (cut || button.scrollWidth > button.clientWidth + 1) problems.push(`cut off: "${outer.name}"`)
      if (outer.height < 44) problems.push(`under 44 px tall: "${outer.name}"`)
      // A word is never broken over two lines: all its letters share one line.
      const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
      for (let text = walker.nextNode(); text; text = walker.nextNode())
        for (const word of (text.textContent ?? '').matchAll(/\S+/g)) {
          const range = document.createRange()
          range.setStart(text, word.index)
          range.setEnd(text, word.index + word[0].length)
          const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)))
          if (tops.size > 1) problems.push(`a word broken over lines: "${word[0]}" in "${outer.name}"`)
        }
    }
    // Held upright, a save card leaves room for the next one: none is taller than half the list it is in.
    if (innerHeight > innerWidth)
      for (const card of document.querySelectorAll('.automata-shell .view button.item.save')) {
        const list = card.closest('.items')
        if (list && card.getBoundingClientRect().height > list.clientHeight / 2)
          problems.push(`a card taller than half its list: "${box(card).name}"`)
      }
    for (const picture of document.querySelectorAll('.automata-shell .view .picture')) {
      const { width, height } = picture.getBoundingClientRect()
      if (Math.abs(width / height - 16 / 9) > 0.03) problems.push(`picture not 16 by 9: ${width} by ${height}`)
    }
    const seen = (part: Element): Box => {
      const own = box(part)
      const list = part.closest('.items')
      if (!list || part === list) return own
      const clip = list.getBoundingClientRect()
      const top = Math.max(own.y, clip.y)
      const bottom = Math.min(own.y + own.height, clip.y + clip.height)
      return { ...own, y: top, height: Math.max(0, bottom - top) }
    }
    const parts = [
      ...document.querySelectorAll(
        '.automata-shell .view header, .automata-shell .view .save-row > button, .automata-shell .view .items > button, .view .back',
      ),
    ]
      .map(seen)
      .filter((part) => part.height > 0 && part.width > 0)
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const overlap = (a: Box, b: Box): boolean =>
      a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
    for (const [i, a] of parts.entries())
      for (const b of parts.slice(i + 1)) if (overlap(a, b)) problems.push(`overlap: "${a.name}" and "${b.name}"`)
    const root = document.scrollingElement
    if (root && root.scrollWidth > root.clientWidth + 1) problems.push('the page scrolls sideways')
    for (const list of document.querySelectorAll('.automata-shell .view .items'))
      if (list.scrollWidth > list.clientWidth + 1) problems.push('the list scrolls sideways')
    return problems
  })

test('7: at each size, text size and language, with the letters on and off, nothing is cut off or overlaps', async ({
  page,
  served,
}, info) => {
  test.setTimeout(300_000)
  const copy = await withSaveList(served.built)
  await seed(page, fourSlots)
  await open(page, copy.url)
  const sizes = [page.viewportSize()]
  // The small phone is measured sideways too (the spec's smallest-phone edge case).
  if (info.project.name === 'small-phone') sizes.push({ width: 640, height: 360 })
  const found: string[] = []
  for (const size of sizes) {
    // oxlint-disable-next-line no-await-in-loop -- one size after the other
    if (size) await page.setViewportSize(size)
    for (const language of ['en', 'es'])
      for (const textSize of [0, 1, 2])
        for (const readableFont of [false, true]) {
          // oxlint-disable-next-line no-await-in-loop -- one setting at a time, each measured after a reload
          await page.evaluate(
            ([lang, text, font]) => {
              const key = 'automata:test-game:settings'
              const kept = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>
              localStorage.setItem(key, JSON.stringify({ ...kept, language: lang, textSize: text, readableFont: font }))
            },
            [language, textSize, readableFont] as const,
          )
          // oxlint-disable-next-line no-await-in-loop
          await page.reload()
          // oxlint-disable-next-line no-await-in-loop
          await reopened(page)
          for (const [event, screen] of [
            ['skip', 'menu'],
            ['continue', 'saves'],
            ['back', 'menu'],
            ['save-cards-pick', 'save-cards-pick'],
          ] as const) {
            // oxlint-disable-next-line no-await-in-loop
            await send(page, event)
            // oxlint-disable-next-line no-await-in-loop
            await screenIs(page, screen)
            if (screen === 'menu') continue
            // oxlint-disable-next-line no-await-in-loop
            await page.evaluate(() => document.fonts.ready)
            // oxlint-disable-next-line no-await-in-loop
            await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
            const at = `${size?.width}x${size?.height} ${language} text ${textSize}${readableFont ? ' letters' : ''} ${screen}`
            // oxlint-disable-next-line no-await-in-loop
            for (const problem of await layoutProblems(page)) found.push(`${at}: ${problem}`)
            // Back can be reached: the list scrolls inside its panel, and Back stays in view below it.
            // oxlint-disable-next-line no-await-in-loop
            await page.locator('.automata-shell .view .back').scrollIntoViewIfNeeded()
            // oxlint-disable-next-line no-await-in-loop
            if (!(await page.locator('.automata-shell .view .back').isVisible()))
              found.push(`${at}: Back is not reached`)
            if (textSize === 2 && readableFont)
              // oxlint-disable-next-line no-await-in-loop
              await info.attach(`${at}`, { body: await page.screenshot(), contentType: 'image/png' })
          }
        }
  }
  expect(found).toEqual([])
  await copy.close()
})

/** What is wrong with the question showing: a part outside the dialog or the page, or a word broken over lines. */
const questionProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const problems: string[] = []
    const modal = document.querySelector('.automata-shell .modal')
    if (!modal) return ['no question']
    const outer = modal.getBoundingClientRect()
    const view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const inside = (box: DOMRect, room: { left: number; top: number; right: number; bottom: number }): boolean =>
      box.left >= room.left - 1 &&
      box.right <= room.right + 1 &&
      box.top >= room.top - 1 &&
      box.bottom <= room.bottom + 1
    for (const part of modal.querySelectorAll('h1, h2, p, button')) {
      const box = part.getBoundingClientRect()
      const name = (part.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)
      if (!inside(box, outer) || !inside(box, view)) problems.push(`cut off: "${name}"`)
      if (part.scrollWidth > part.clientWidth + 1) problems.push(`spills sideways: "${name}"`)
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
      for (let text = walker.nextNode(); text; text = walker.nextNode())
        for (const word of (text.textContent ?? '').matchAll(/\S+/g)) {
          const range = document.createRange()
          range.setStart(text, word.index)
          range.setEnd(text, word.index + word[0].length)
          const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)))
          if (tops.size > 1) problems.push(`a word broken over lines: "${word[0]}" in "${name}"`)
        }
    }
    const buttons = [...modal.querySelectorAll('button')].map((button) => button.getBoundingClientRect())
    for (const [i, a] of buttons.entries())
      for (const b of buttons.slice(i + 1))
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
          problems.push('two answers overlap')
    return problems
  })

test('7: held sideways in a bare page (640 by 360), a save card still shows its picture', async ({ page, served }) => {
  // Only the screen's own short box (16em, a game's 212 px box) puts the picture aside (review I2).
  const copy = await withSaveList(served.built)
  await seed(page, fourSlots)
  await page.setViewportSize({ width: 640, height: 360 })
  await open(page, copy.url)
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  const picture = page.locator('.automata-shell .view button.item.save img.picture').first()
  await expect(picture).toBeVisible()
  expect((await picture.boundingBox())?.width ?? 0).toBeGreaterThan(40)
  await copy.close()
})

/** A damaged card's line, in English and Spanish. */
const damaged = /This save is damaged\.|Esta partida está dañada\./

/**
 * The damaged cards whose words cannot be read at any scroll of their list: each one's words are scrolled to the
 * middle of the room the fades leave, and must then sit inside the list and clear of the fades (card critic, I1).
 */
async function unreadCards(page: Page): Promise<string[]> {
  const words = page.locator('.automata-shell .view button.item.save .words')
  const found: string[] = []
  // oxlint-disable no-await-in-loop -- one card after the other, each scrolled and measured
  for (let i = 0; i < (await words.count()); i += 1) {
    const one = words.nth(i)
    if (!damaged.test((await one.textContent()) ?? '')) continue
    // The list alone is scrolled (never the page), so the words sit in the middle of the room the fades leave.
    await one.evaluate((part) => {
      const list = part.closest('.items') as HTMLElement
      const [box, room] = [part.getBoundingClientRect(), list.getBoundingClientRect()]
      const style = getComputedStyle(list)
      const em = parseFloat(style.fontSize)
      const band = (parseFloat(style.getPropertyValue('--fade')) || 2.2) * em
      const top = list.clientHeight > 6 * em ? band : 0
      list.scrollTop += box.top - room.top - top - (room.height - top - band - box.height) / 2
    })
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    const problem = await one.evaluate((part) => {
      const list = part.closest('.items') as HTMLElement
      const room = list.getBoundingClientRect()
      // The fades as they are drawn: the list's mask starts clear when its top fades and ends clear when its foot does.
      const style = getComputedStyle(list)
      const mask = style.maskImage === 'none' ? style.webkitMaskImage : style.maskImage
      // The band's size: the list's own `--fade` (a short list keeps 0.44em), else 2.2em.
      const fade = (parseFloat(style.getPropertyValue('--fade')) || 2.2) * parseFloat(style.fontSize)
      const clear = /^(rgba\(0, 0, 0, 0\)|transparent)/
      const stops = mask.startsWith('linear-gradient(') ? mask.slice(16, -1).split(/,\s*(?![^(]*\))/) : []
      const above = stops.length > 0 && clear.test(stops[0] ?? '') ? fade : 0
      const below = stops.length > 0 && clear.test(stops.at(-1) ?? '') ? fade : 0
      const box = part.getBoundingClientRect()
      const name = (part.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50)
      return box.top < room.top + above - 1 || box.bottom > room.bottom - below + 1
        ? `words not readable at any scroll: "${name}" (${Math.round(box.height)} px of words, ${Math.round(room.height)} px of list, fades ${Math.round(above)} + ${Math.round(below)} px)`
        : ''
    })
    if (problem) found.push(problem)
  }
  // oxlint-enable no-await-in-loop
  // While more of the list is hidden below, its foot fades, so a list with one card in view still says there is more
  // (a touch screen's scroll bar is hidden; review I1).
  await words.first().evaluate((part) => void ((part.closest('.items') as HTMLElement).scrollTop = 0))
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  const sign = await page.locator('.automata-shell .view .items').evaluate((list) => {
    const style = getComputedStyle(list)
    const mask = style.maskImage === 'none' ? style.webkitMaskImage : style.maskImage
    return list.scrollHeight - list.clientHeight <= 6 || /(rgba\(0, 0, 0, 0\)|transparent)\)$/.test(mask)
  })
  if (!sign) found.push('more saves are hidden below and nothing says so')
  return found
}

test('7: the damaged cards and their question are whole at each size, text size and language, in the 212 px box', async ({
  page,
  served,
}, info) => {
  test.setTimeout(300_000)
  const copy = await withSaveList(served.built)
  // The 52px top bar and 34px touch strip leave 274px for the game on a 640 by 360 page.
  const example = await framed(copy.dir, { controlsBanner: true, topBar: {} }, { start: 'own' })
  await seedDamaged(page)
  await open(page, copy.url)
  const looks = [{ url: copy.url, size: page.viewportSize() }]
  // Keep the framed and bare 212px cases alongside the sideways phone.
  if (info.project.name === 'small-phone')
    looks.push(
      { url: example.url, size: { width: 640, height: 360 } },
      { url: example.url, size: { width: 640, height: 298 } },
      { url: copy.url, size: { width: 640, height: 212 } },
    )
  const found: string[] = []
  // oxlint-disable no-await-in-loop -- one look after the other, each measured after a reload
  for (const { url, size } of looks)
    for (const [language, textSize, readableFont] of [
      ['en', 0, false],
      ['en', 2, true],
      ['es', 0, false],
      ['es', 2, true],
    ] as const) {
      if (size) await page.setViewportSize(size)
      await page.evaluate(
        ([lang, text, font]) => {
          const key = 'automata:test-game:settings'
          const kept = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>
          localStorage.setItem(key, JSON.stringify({ ...kept, language: lang, textSize: text, readableFont: font }))
        },
        [language, textSize, readableFont] as const,
      )
      await page.goto(url)
      await reopened(page)
      await send(page, 'skip')
      await send(page, 'continue')
      await screenIs(page, 'saves')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
      if (url === example.url) {
        const box = await page.locator('.automata-shell').boundingBox()
        expect(box?.height).toBe(size?.height === 360 ? 274 : 212)
      }
      const shape = url === example.url ? ' example' : ''
      const at = `${size?.width}x${size?.height}${shape} ${language} text ${textSize}${readableFont ? ' letters' : ''}`
      for (const problem of await layoutProblems(page)) found.push(`${at} list: ${problem}`)
      if (url === example.url && language === 'es' && textSize === 2) {
        // Save 2 is the ordinary card. Leave the bottom 10 px for the fade, just as a key press should.
        const ordinary = page.locator('.automata-shell .view .save-row').filter({ hasText: 'Partida 2' })
        await ordinary.evaluate((row) => {
          const list = row.closest('.items') as HTMLElement
          list.scrollTop += row.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom + 10
        })
        await frames(page, 2)
        const whole = await ordinary.evaluate((row) => {
          const room = row.closest('.items')?.getBoundingClientRect()
          return ['button.save', 'button.bin'].map((selector) => {
            const box = row.querySelector(selector)?.getBoundingClientRect()
            return (
              box &&
              room &&
              box.height >= 44 &&
              box.top >= room.top - 1 &&
              box.bottom <= room.bottom - 9 &&
              box.left >= room.left - 1 &&
              box.right <= room.right + 1
            )
          })
        })
        expect(whole, 'the ordinary Spanish card and its bin fit above the fade').toEqual([true, true])
        await info.attach('Spanish save and bin', { body: await page.screenshot(), contentType: 'image/png' })
      }
      for (const problem of await unreadCards(page)) found.push(`${at} list: ${problem}`)
      await info.attach(`${at} list`, { body: await page.screenshot(), contentType: 'image/png' })
      await send(page, 'slot-auto')
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
      for (const problem of await questionProblems(page)) found.push(`${at} question: ${problem}`)
      await info.attach(`${at} question`, { body: await page.screenshot(), contentType: 'image/png' })
      await send(page, 'ask-no')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  // oxlint-enable no-await-in-loop
  expect(found).toEqual([])
  await example.close()
  await copy.close()
})

/** Where the sign is and every button showing, to tell that the sign covers none of them. */
const signOverlaps = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const sign = document.querySelector('.automata-shell .saving')?.getBoundingClientRect()
    if (!sign) return ['no sign']
    return [...document.querySelectorAll('.automata-shell button')]
      .map((button) => ({ box: button.getBoundingClientRect(), name: (button.textContent ?? '').trim().slice(0, 30) }))
      .filter(
        ({ box }) =>
          box.width > 0 &&
          sign.x < box.x + box.width &&
          box.x < sign.x + sign.width &&
          sign.y < box.y + box.height &&
          box.y < sign.y + sign.height,
      )
      .map(({ name }) => `the sign covers "${name}"`)
  })

test('8: a Save by hand shows the sign at once, for 350 ms, a ring with no words that covers no button', async ({
  page,
  served,
}) => {
  const copy = await withSaveList(served.built)
  await page.clock.install()
  await open(page, copy.url)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await send(page, 'pause')
  await screenIs(page, 'pause')
  await send(page, 'save-cards-pick')
  await screenIs(page, 'save-cards-pick')
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  const sign = page.locator('.automata-shell .saving')
  await expect(sign).toHaveCount(0)
  // From here the page's time moves only by hand, so the 350 ms are read exactly.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
  await pressBy(page, await way(page), 'Save 1')
  await expect(sign).toBeVisible()
  await expect(sign).toHaveText('')
  await expect(page.locator('.automata-shell .saving-words')).toHaveText('Saving')
  const box = await sign.boundingBox()
  expect(box?.width).toBe(36)
  expect(box?.height).toBe(36)
  // The card now holds the save, and the screen stays.
  await expect(cards(page).first()).toContainText('Under 1 min played')
  await screenIs(page, 'save-cards-pick')
  expect(await signOverlaps(page)).toEqual([])
  await test.info().attach('sign-on-save-list', { body: await page.screenshot(), contentType: 'image/png' })
  await page.clock.runFor(300)
  await expect(sign).toBeVisible()
  // Back on the pause screen while it still shows: it covers none of its buttons.
  await backBy(page, await way(page))
  await screenIs(page, 'pause')
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  expect(await signOverlaps(page)).toEqual([])
  await test.info().attach('sign-on-pause', { body: await page.screenshot(), contentType: 'image/png' })
  await page.clock.runFor(300)
  await expect(sign).toHaveCount(0)
  await copy.close()
})

test('8: the ring turns at full motion and holds still with Less motion', async ({ page, served }) => {
  const copy = await withSaveList(served.built)
  await page.clock.install()
  await open(page, copy.url)
  const turned = async (motion: number): Promise<string> => {
    await page.evaluate((level) => {
      for (const slot of ['auto', '1', '2', '3']) localStorage.removeItem(`automata:test-game:save:${slot}`)
      const key = 'automata:test-game:settings'
      const kept = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>
      localStorage.setItem(key, JSON.stringify({ ...kept, motion: level }))
    }, motion)
    await page.reload()
    await reopened(page)
    await send(page, 'skip')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await send(page, 'pause')
    await send(page, 'save-cards-pick')
    await screenIs(page, 'save-cards-pick')
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await pressBy(page, await way(page), 'Save 2')
    await page.clock.runFor(200)
    const transform = await page
      .locator('.automata-shell .saving .ring')
      .evaluate((ring) => getComputedStyle(ring).transform)
    await page.clock.resume()
    return transform
  }
  expect(await turned(0)).not.toBe('none')
  expect(await turned(2)).toBe('none')
  await copy.close()
})
