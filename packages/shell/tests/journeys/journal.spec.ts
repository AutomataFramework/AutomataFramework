import type { Page } from '@playwright/test'
import { reach, tick } from '../lib/game-pieces.ts'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { screenIs, changeFile, expect, framed, frames, open, padPress, padStandIn, test } from '../lib/fixture.ts'
import { keep } from '../lib/notice-page.ts'
import { painted } from '../lib/select-contrast.ts'
async function book(built: string, empty = false) {
  const copy = await framed(built, { ruleMemory: 'game.memory' })
  const files = [
    {
      kind: 'goals',
      id: 'tasks',
      goals: empty
        ? []
        : [
            { id: 'option', words: 'delivery', optional: true },
            { id: 'main', words: 'baker' },
            { id: 'done', words: 'bread' },
            { id: 'closed', words: 'time' },
            { id: 'later', words: 'musicBy', needs: ['main'] },
          ],
    },
    {
      kind: 'found',
      id: 'notes',
      groups: [{ id: 'notes', label: 'stars' }],
      counts: true,
      things: ['a', 'b', 'c'].map((id, index) => ({
        id,
        group: 'notes',
        icon: '◇',
        name: ['bread', 'delivery', 'musicBy'][index],
        says: 'bridge',
      })),
    },
    {
      kind: 'tips',
      id: 'lessons',
      tips: [
        { id: 'bread', words: 'baker' },
        { id: 'jump', action: 'jump', words: 'jumpTip' },
      ],
    },
    {
      kind: 'select',
      id: 'guide',
      tabs: [
        {
          type: 'journal',
          id: 'book',
          goals: 'tasks',
          found: 'notes',
          talk: true,
          ...(empty ? {} : { tips: 'lessons' }),
        },
        ...['inventory', 'equipment', 'skills', 'map', 'stats'].map((type) => ({
          type,
          id: type,
          [['inventory', 'equipment'].includes(type) ? 'items' : type]: 'stuff',
        })),
      ],
    },
  ]
  const entries = files.map((file) => {
    const path = file.id + '.json'
    writeFileSync(join(copy.dir, path), JSON.stringify({ format: 1, ...file }))
    return { id: file.id, kind: file.kind, path }
  })
  changeFile(copy.dir, 'automata.json', (file) => ({
    ...file,
    extensions: ['journal', 'tips', 'goals'],
    content: [...(file.content as unknown[]), ...entries],
  }))
  changeFile(copy.dir, 'screens/flow.json', (file) => {
    ;(file.screens as { play: { select: string } }).play.select = 'guide'
    return file
  })
  changeFile(copy.dir, 'config/controls.json', (file) => ({
    ...file,
    actions: [
      ...(file.actions as unknown[]),
      { id: 'select', label: 'goal', kind: 'button', keys: ['KeyI'], pad: ['button:8'] },
    ],
  }))
  return copy
}
for (const [language, textSize] of [
  ['en', 0],
  ['es', 2],
] as const) {
  test('C58–C65 C88 C92 C95 C103 Journal and live tips ' + language, async ({ page, served }, info) => {
    const copy = await book(served.built)
    try {
      await padStandIn(page)
      await keep(page, { language, textSize, flashSeen: true })
      await page.setViewportSize({ width: 360, height: 640 })
      await open(page, copy.url, '?journal')
      const prompt = page.locator('.tip-prompt')
      await expect(prompt).toBeVisible()
      const notice = page.locator('[data-notice=starCaught]')
      await expect(notice).toBeVisible()
      expect(await painted(notice)).toBeGreaterThanOrEqual(4.5)
      const shot = async (name: string) => {
        await frames(page)
        await page.screenshot({ path: info.outputPath(language + '-' + name + '.png') })
      }
      await shot('tip')
      async function capture(state: string) {
        if (info.project.name !== 'computer') return
        for (const [width, height] of [
          [300, 640],
          [1280, 720],
          [640, 212],
          [640, 183],
          [360, 640],
        ] as const) {
          // oxlint-disable-next-line no-await-in-loop -- capture each size of the same state
          await test.step(state + width + 'x' + height, async () => {
            await page.setViewportSize({ width, height })
            await shot(state + '-' + width + 'x' + height)
          })
        }
      }
      await capture('prompt')
      await page.keyboard.press('Space')
      await expect(prompt).toHaveText(language === 'en' ? 'Help the baker' : 'Ayuda al panadero')
      await page.keyboard.press('i')
      const tabs = page.locator('.journal button[aria-pressed]')
      await expect(tabs).toHaveCount(4)
      const lines = page.locator('.journal .lines')
      await expect(lines.locator('.entry')).toHaveCount(4)
      await expect(lines.locator('.entry').first()).toContainText(
        language === 'en' ? 'Help the baker' : 'Ayuda al panadero',
      )
      for (const [width, height] of [
        [360, 640],
        [300, 640],
        [1280, 720],
        [640, 212],
        [640, 183],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop -- resize one open Journal
        await test.step(width + 'x' + height, async () => {
          await page.setViewportSize({ width, height })
          await shot(width + 'x' + height)
          const boxes = await tabs.evaluateAll((nodes) =>
            nodes.map((node) => node.getBoundingClientRect().toJSON() as DOMRect),
          )
          expect(new Set(boxes.map((box) => box.top)).size).toBe(height < 260 ? 2 : 1)
          expect(boxes.every((box) => box.width >= 44 && box.height >= 44)).toBe(true)
          if (width === 1280)
            await expect(page.locator('.game-screen h1')).toHaveText(language === 'en' ? 'Select' : 'Mochila')
          if (width < 600) {
            const widths = await page
              .locator('.outer .tabs button')
              .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().width))
            expect(widths).toHaveLength(6)
            expect(widths).toEqual(Array(6).fill(44))
          }
          if (width < 600)
            await expect(page.locator('.game-screen h1')).toHaveText(language === 'en' ? 'Journal' : 'Diario')
        })
      }
      await page.setViewportSize({ width: 360, height: 640 })
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Enter')
      await expect(lines.locator('button')).toHaveCount(2)
      await expect(lines).toContainText(language === 'en' ? '2 of 3' : '2 de 3')
      await lines.locator('button').first().click()
      await expect(lines.getByRole('dialog')).toBeVisible()
      await shot('detail')
      await capture('detail')
      const back = page.locator('.game-screen header button')
      const close = page.locator('.game-screen .outer > button').last()
      for (const [direction, button, target] of [
        ['Down', 13, back],
        ['Up', 12, close],
        ['Right', 15, back],
        ['Left', 14, close],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop -- cross the inert list in each direction
        await test.step(direction, async () => {
          const from = target === back ? close : back
          await from.focus()
          await page.keyboard.press('Arrow' + direction)
          await expect(target).toBeFocused()
          await from.focus()
          await padPress(page, button)
          await expect(target).toBeFocused()
        })
      }
      await page.keyboard.press('Escape')
      await expect(lines.getByRole('dialog')).toHaveCount(0)
      await tabs.nth(1).focus()
      await padPress(page, 15)
      await padPress(page, 0)
      await expect(lines.locator('p')).toHaveCount(301)
      await expect(lines.locator('p').last()).toBeInViewport()
      await expect(lines.locator('p').last()).toHaveCSS('display', 'block')
      await expect(lines).toContainText(
        language === 'en' ? 'Earlier lines are not kept' : 'No se guardan las líneas anteriores',
      )
      await expect(lines.locator('p').last()).toContainText(language === 'en' ? 'You: Buy bread' : 'Tú: Compra pan')
      await shot('talk')
      await tabs.nth(2).focus()
      await page.keyboard.press('ArrowDown')
      await expect(tabs.last()).toBeFocused()
      await lines.evaluate((node) => (node.scrollTop = 0))
      await tabs.nth(2).focus()
      await padPress(page, 12)
      await expect(tabs.nth(1)).toBeFocused()
      if (info.project.use.hasTouch) await tabs.last().tap()
      else await tabs.last().click()
      await expect(lines.locator('.entry')).toHaveCount(2)
      await expect(lines.locator('.entry').first()).toHaveText(
        language === 'en' ? 'Help the baker' : 'Ayuda al panadero',
      )
      if (info.project.use.hasTouch)
        await expect(lines.locator('.face')).toHaveText(language === 'en' ? 'Jump' : 'Saltar')
      await shot('tips')
      await page.keyboard.press(']')
      await expect(tabs).toHaveCount(0)
      await padPress(page, 4)
      await expect(tabs).toHaveCount(4)
    } finally {
      await copy.close()
    }
  })
}
for (const language of ['en', 'es']) {
  test('C58 C103 Empty Journal omits Tips ' + language, async ({ page, served }, info) => {
    const copy = await book(served.built, true)
    try {
      await keep(page, { language, textSize: language === 'en' ? 0 : 2, flashSeen: true })
      await page.setViewportSize({ width: 360, height: 640 })
      await open(page, copy.url, '?journal&empty')
      const button = page.locator('.select-pair button').first()
      if (info.project.use.hasTouch) await button.tap()
      else await button.click()
      const tabs = page.locator('.journal button[aria-pressed]')
      await expect(tabs).toHaveCount(3)
      await expect(page.locator('.journal .lines')).toHaveText(
        language === 'en' ? 'No goals yet' : 'Aún no hay objetivos',
      )
      await page.screenshot({ path: info.outputPath(language + '-empty.png') })
      if (info.project.name === 'computer')
        for (const [width, height] of [
          [300, 640],
          [1280, 720],
          [640, 212],
          [640, 183],
        ] as const) {
          // oxlint-disable-next-line no-await-in-loop -- capture the empty screen in each layout
          await test.step('empty ' + width + 'x' + height, async () => {
            await page.setViewportSize({ width, height })
            await frames(page)
            await page.screenshot({ path: info.outputPath(language + '-empty-' + width + 'x' + height + '.png') })
          })
        }
      await tabs.last().click()
      await expect(page.locator('.journal .lines')).toHaveText(
        language === 'en' ? 'Nobody has spoken yet' : 'Aún no ha hablado nadie',
      )
    } finally {
      await copy.close()
    }
  })
}

for (const contrast of [0, 1, 2]) {
  test('C92 C97 Notice beside the prompt at contrast ' + contrast, async ({ page, served }, info) => {
    const copy = await book(served.built)
    try {
      await keep(page, { contrast, flashSeen: true })
      await open(page, copy.url, '?journal')
      const notice = page.locator('[data-notice=starCaught]')
      const tip = page.locator('.tip-prompt')
      await expect(tip).toBeVisible()
      await expect(notice).toBeVisible()
      expect(await painted(notice)).toBeGreaterThanOrEqual(4.5)
      const a = (await tip.boundingBox())!,
        b = (await notice.boundingBox())!
      expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true)
      await page.screenshot({ path: info.outputPath('contrast-' + contrast + '.png') })
    } finally {
      await copy.close()
    }
  })
}

test('C65 C93 A held tip waits for space and speaks only once', async ({ page, served }) => {
  const copy = await book(served.built, true)
  try {
    await keep(page, { language: 'es', textSize: 2, narrateGame: true, flashSeen: true })
    await recordSpeech(page, true)
    await page.setViewportSize({ width: 640, height: 183 })
    await open(page, copy.url, '?journal&empty&feedback&touch')
    await expect(page.locator('.dialogue')).toBeVisible()
    await page.evaluate(() => {
      const bus = (window as unknown as { ownEvents: { emit(name: string, items: unknown[]): void } }).ownEvents
      bus.emit('feedback', [{ type: 'tip', id: 'long', words: 'directions', at: window['__automata'].state().tick }])
    })
    const tip = page.locator('.tip-prompt')
    await expect(tip).toHaveCount(0)
    await page.evaluate(() =>
      window['__automata'].feedRuns([
        [1, [{ down: [], sticks: {}, commands: [{ name: 'talk.choose', params: { index: 1 } }] }]],
      ]),
    )
    await expect(tip).toHaveCount(1)
    await expect(tip).toHaveClass(/smaller/)
    await expect(tip).toBeHidden()
    await page.setViewportSize({ width: 640, height: 640 })
    await expect(tip).toBeVisible()
    await expect(tip).not.toHaveClass(/smaller/)
    await page.keyboard.press('i')
    await expect(tip).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(tip).toBeVisible()
    const said = await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)
    expect(said.filter((text) => text.startsWith('Consejo:'))).toHaveLength(1)
  } finally {
    await copy.close()
  }
})

test('C65 A tip without an action lasts 480 game ticks', async ({ page, served }) => {
  const copy = await book(served.built, true)
  try {
    await keep(page, { flashSeen: true })
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await open(page, copy.url, '?journal&empty&feedback')
    await page.clock.pauseAt(new Date('2026-01-01T00:05:00Z'))
    await page.evaluate(() => {
      const bus = (window as unknown as { ownEvents: { emit(name: string, items: unknown[]): void } }).ownEvents
      bus.emit('feedback', [{ type: 'tip', id: 'short', words: 'baker', at: window['__automata'].state().tick }])
    })
    const tip = page.locator('.tip-prompt')
    await expect(tip).toBeVisible()
    const start = await tick(page)
    await reach(page, start + 479)
    expect(await tick(page)).toBe(start + 479)
    await expect(tip).toBeVisible()
    await reach(page, start + 480)
    await expect(tip).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

test('C62 C64 Read each tab with one input and the remapped jump button', async ({ page, served }, info) => {
  const copy = await book(served.built)
  try {
    const pad = info.project.name === 'tablet',
      touch = info.project.name === 'small-phone'
    if (pad) await padStandIn(page)
    await keep(page, {
      flashSeen: true,
      bindings: [
        {
          keys: { jump: ['KeyJ'], select: ['KeyI'], move: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] },
          pad: { jump: ['button:2'], select: ['button:8'], move: ['stick:left', 'dpad'] },
          tap: [],
        },
      ],
    })
    await open(page, copy.url, '?journal')
    await expect(page.locator('.tip-prompt')).toBeVisible()
    if (touch) await page.locator('.select-pair button').first().tap()
    else if (pad) await padPress(page, 8)
    else await page.keyboard.press('i')
    const tabs = page.locator('.journal .inner button')
    const lines = page.locator('.journal .lines')
    await expect(lines).toContainText('Optional')
    await expect(lines).toContainText('No longer open')
    for (const [index, words] of ['2 of 3', 'You: Buy bread', 'Help the baker'].entries()) {
      // oxlint-disable-next-line no-await-in-loop -- each input advances by one tab
      await test.step(words, async () => {
        if (touch) await tabs.nth(index + 1).tap()
        else if (pad) {
          await padPress(page, 15)
          await padPress(page, 0)
        } else {
          await page.keyboard.press('ArrowRight')
          await page.keyboard.press('Enter')
        }
        await expect(lines).toContainText(words)
      })
    }
    if (pad) await expect(lines.locator('.picture')).toBeVisible()
    else if (!touch) await expect(lines.locator('.cap')).toHaveText('J')
    else await expect(lines.locator('.face')).toHaveText('Jump')
  } finally {
    await copy.close()
  }
})
const walkToStar = (x: number, y: number) => ({ down: ['pointer'], sticks: { pointer: [x, y] } })
test('C65 Replaying the same round shows no tip', async ({ page, served }) => {
  const copy = await book(served.built)
  try {
    await keep(page, { flashSeen: true })
    await open(page, copy.url, '?journal')
    await expect(page.locator('.tip-prompt')).toBeVisible()
    await page.evaluate(
      (runs) => window['__automata'].feedRuns(runs),
      [
        [150, [{ down: [], sticks: {} }]],
        [95, [walkToStar(300, 160)]],
        [60, [walkToStar(420, 250)]],
        [400, [walkToStar(520, 90)]],
      ],
    )
    await screenIs(page, 'win')
    await page.evaluate(() => window['__automata'].send('watch-replay'))
    await expect(page.locator('.replay-bar')).toBeVisible()
    await frames(page, 20)
    await expect(page.locator('.tip-prompt')).toHaveCount(0)
  } finally {
    await copy.close()
  }
})

for (const journal of [false, true]) {
  test('C58 C103 Select with ' + (journal ? 'only Talk in Journal' : 'no Journal'), async ({ page, served }) => {
    const copy = await book(served.built, true)
    try {
      changeFile(copy.dir, 'guide.json', (file) => ({
        ...file,
        tabs: journal
          ? [{ type: 'journal', id: 'book', talk: true }]
          : [{ type: 'inventory', id: 'bag', items: 'stuff' }],
      }))
      await keep(page, { flashSeen: true })
      await open(page, copy.url, '?journal&empty')
      await page.keyboard.press('i')
      await expect(page.locator('.game-screen')).toBeVisible()
      await expect(page.locator('.journal button[aria-pressed]')).toHaveCount(journal ? 1 : 0)
      if (journal) await expect(page.locator('.journal')).toContainText('Nobody has spoken yet')
      else await expect(page.getByRole('button', { name: 'Journal' })).toHaveCount(0)
    } finally {
      await copy.close()
    }
  })
}

test('C61 Changing language translates the current round’s Talk history', async ({ page, served }) => {
  const copy = await book(served.built)
  try {
    await keep(page, { language: 'en', flashSeen: true })
    await open(page, copy.url, '?journal')
    await expect(page.locator('.tip-prompt')).toBeVisible()
    const talk = page.locator('.journal .inner button').nth(2)
    const last = page.locator('.journal .lines p').last()
    await page.keyboard.press('i')
    await talk.click()
    await expect(last).toContainText('You: Buy bread')
    await page.keyboard.press('Escape')
    const send = (event: string) => page.evaluate((name) => window['__automata'].send(name), event)
    await send('pause')
    await send('settings')
    await send('language')
    await page.getByRole('radio', { name: 'Español', exact: true }).dispatchEvent('click')
    await page.locator('.modal [role=dialog] button.primary').dispatchEvent('click')
    await expect(page.locator('.modal')).toBeHidden()
    await send('back')
    await send('back')
    await send('resume')
    await screenIs(page, 'play')
    await page.keyboard.press('i')
    await talk.click()
    await expect(last).toContainText('Tú: Compra pan')
  } finally {
    await copy.close()
  }
})

async function recordSpeech(page: Page, withDialogue: boolean) {
  await page.addInitScript((pairTalk) => {
    const spoken: string[] = []
    Object.assign(window, { spoken })
    if (pairTalk) Object.assign(window, { pairTalk })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        cancel() {},
        speak(line: SpeechSynthesisUtterance) {
          spoken.push(line.text)
          queueMicrotask(() => line.dispatchEvent(new Event('end')))
        },
      },
    })
  }, withDialogue)
}
test('C65 A tip speaks the translated action when there is no touch button', async ({ page, served }, info) => {
  const copy = await book(served.built)
  try {
    await keep(page, { language: 'es', flashSeen: true, narrateGame: true })
    await recordSpeech(page, false)
    changeFile(copy.dir, 'config/controls.json', (file) => {
      const actions = file.actions as { id: string; touch?: boolean }[]
      actions.find((action) => action.id === 'jump')!.touch = false
      return file
    })
    await open(page, copy.url, '?journal')
    const prompt = page.locator('.tip-prompt')
    await expect(prompt).toBeVisible()
    const button = info.project.use.hasTouch ? 'Saltar' : 'Space'
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window as unknown as { spoken: string[] }).spoken.filter((line) => line.startsWith('Consejo:')),
        ),
      )
      .toEqual(['Consejo: Pulsa ' + button + ' para saltar'])
  } finally {
    await copy.close()
  }
})
