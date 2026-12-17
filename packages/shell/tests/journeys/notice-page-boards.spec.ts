// Step 10a S10a-1d, criterion 11: both full pages drawn exactly as the owner's mockup boards, the fixtures in
// `fixtures/notice-modal/`.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, noGraphicsCard, open, test } from '../lib/fixture.ts'
import { asExample, card, fit, fullPageUp, keep, nearBoard, settled } from '../lib/notice-page.ts'

// the menu shows with the board's focus (on the computer, the menu's first button).
const fixtures = join(fileURLToPath(new URL('../', import.meta.url)), 'fixtures/notice-modal')
type Board = {
  shell: number[]
  card: number[]
  title: number[]
  body: number[] | null
  titleWords: string
  bodyWords: string | null
  button: number[]
  buttonWords: string
  listHides: number
  cardHides: number
  wordsHide: number
  after: { screen: string; focus: string | null }
}
const touchAt = (width: number, height: number) => ({ viewport: { width, height }, isMobile: true, hasTouch: true })
const boardSizes = {
  phoneS: { use: touchAt(640, 360) },
  phoneU: { use: touchAt(360, 640) },
  box: { use: touchAt(640, 360), framed: 212 },
  siteBox: { use: touchAt(310, 320), framed: 174 },
  tablet: { use: touchAt(1080, 810) },
  computer: { use: { viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false } },
} as const
const boardLooks = ['en', 'es', 'en2', 'es2', 'en2l', 'es2l'] as const
/**
 * One board sits at a wrap edge. On phoneU in English the notice's title needs 324.7 px for its longer half in a
 * 322.6 px box, so here and in the mockup it takes three lines; CI's Chromium draws Noto Sans a little narrower and fits
 * it on two, with the button 18 px higher, still whole and centred. Narrowing the title moved 37 of the 144 mockup
 * pictures, so the owner allowed a few pixels of tolerance (2026-12-17 01:15 UTC): this board also passes as that
 * two-line drawing, pinned here, and no other board does.
 */
const otherWrap: Record<string, Partial<Board>> = {
  'full/phoneU-en': { title: [19, 243, 323, 71], button: [29, 341, 303, 60] },
}

for (const [sizeName, size] of Object.entries(boardSizes))
  test.describe(`11: the mockup's boards on ${sizeName}`, () => {
    test.use(size.use)
    for (const look of boardLooks)
      for (const which of ['flash', 'full'] as const)
        test(`11: ${which === 'full' ? 'the notice' : 'the flashing-lights warning'} on ${sizeName} in ${look} is drawn where its board has it`, async ({
          page,
          served,
        }) => {
          test.skip(test.info().project.name !== 'computer', 'the boards were shot in Chromium, as this profile runs')
          const drawnBoard = JSON.parse(
            readFileSync(join(fixtures, which, `${sizeName}-${look}.json`), 'utf8'),
          ) as Board
          const language = look.slice(0, 2)
          await noGraphicsCard(page)
          await keep(page, {
            language,
            flashSeen: which === 'full',
            gpuNoted: which !== 'full',
            textSize: look.includes('2') ? 2 : 0,
            readableFont: look.endsWith('l'),
          })
          const copy = 'framed' in size ? await asExample(served.built) : undefined
          try {
            await open(page, `${copy?.url ?? served.url}`, size.use.hasTouch ? '?touch' : '', 'left')
            const cover = page.locator('.automata-press-to-start')
            if (await cover.isVisible()) await (size.use.hasTouch ? cover.tap() : cover.click())
            if ('framed' in size) await fit(page, { name: sizeName, viewport: size.use.viewport, framed: size.framed })
            await fullPageUp(page)
            await settled(page)
            // The boards were shot with every font in; measured before a font arrives, the words sit elsewhere.
            await page.evaluate(() => document.fonts.ready)
            const drawn = await card(page).evaluate((dialog) => {
              // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, which has no outer scope to share
              const box = (one: Element): number[] => {
                const r = one.getBoundingClientRect()
                return [r.left, r.top, r.width, r.height].map(Math.round)
              }
              const shell = document.querySelector('.automata-shell') as HTMLElement
              const list = dialog.querySelector('.items') as HTMLElement
              const area = dialog.querySelector('.words') as HTMLElement
              const body = dialog.querySelector('p.text')
              const button = dialog.querySelector('button') as HTMLElement
              return {
                shell: box(shell),
                card: box(dialog),
                title: box(dialog.querySelector('h1') as Element),
                body: body ? box(body) : null,
                titleWords: (dialog.querySelector('h1') as HTMLElement).innerText,
                bodyWords: body ? (body as HTMLElement).innerText : null,
                button: box(button),
                buttonWords: button.innerText,
                listHides: list.scrollHeight - list.clientHeight,
                cardHides: dialog.scrollHeight - dialog.clientHeight,
                wordsHide: area.scrollHeight - area.clientHeight,
                faded: getComputedStyle(area).maskImage !== 'none',
                scrim: document.querySelector('.automata-shell .modal .scrim') !== null,
              }
            })
            // The board's own drawing, or for the one board at a wrap edge its pinned two-line drawing (see `otherWrap`).
            const wrapped = otherWrap[`${which}/${sizeName}-${look}`]
            const board =
              wrapped && !nearBoard(drawn.title, drawnBoard.title) ? { ...drawnBoard, ...wrapped } : drawnBoard
            const shown = `drawn ${JSON.stringify(drawn)}, board ${JSON.stringify(board)}`
            expect(
              {
                fills: drawn.card.join() === drawn.shell.join() && board.card.join() === board.shell.join(),
                scrim: drawn.scrim,
                title: nearBoard(drawn.title, board.title),
                body: nearBoard(drawn.body, board.body),
                button: nearBoard(drawn.button, board.button),
                words: [drawn.titleWords, drawn.bodyWords, drawn.buttonWords],
                hides: [drawn.listHides, drawn.cardHides],
                wordsHide: Math.abs(drawn.wordsHide - board.wordsHide) <= 4,
                faded: drawn.faded,
              },
              shown,
            ).toEqual({
              fills: true,
              scrim: false,
              title: true,
              body: true,
              button: true,
              words: [board.titleWords, board.bodyWords, board.buttonWords],
              hides: [0, 0],
              wordsHide: true,
              faded: board.wordsHide > 6,
            })
            if (which === 'full') expect(board.wordsHide).toBeLessThanOrEqual(6)
            if (size.use.hasTouch) await card(page).getByRole('button').tap()
            else await page.keyboard.press('Enter')
            await page.waitForFunction(() => window['__automata'].screen() === 'menu')
            await settled(page)
            const focus = await page.evaluate(() => {
              const active = document.activeElement as HTMLElement | null
              return active?.tagName === 'BUTTON' ? active.innerText : null
            })
            expect(focus).toBe(size.use.hasTouch ? null : board.after.focus)
          } finally {
            await copy?.close()
          }
        })
  })
