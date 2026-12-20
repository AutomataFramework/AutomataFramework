// What the shell's browser tests share: the built test game, served once for each worker, and a few ways to drive it.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Locator, type Page, test as base, expect } from '@playwright/test'
import { buildTestGame, copyOf, serve, setRoundSeconds } from './test-game.ts'

type Automata = {
  online: import('../../src/features/room-session/session.ts').RoomSession['inspect']
  device(): { turn: boolean; gate: boolean; back: boolean }
  ready: boolean
  started: boolean
  played(): number
  graphics(): { level: number; resolution: number }
  /** Step 10c: the scale, the canvas's box on the page and the view, in the game's own pixels. */
  view(): {
    searches: number
    origin: [number, number]
    uncovered: { left: number; top: number; right: number; bottom: number }
    scale: number
    canvas: { left: number; top: number; width: number; height: number }
    view: { left: number; top: number; right: number; bottom: number }
  }
  debug: null | {
    lines(): string[]
    at(label: string): { x: number; y: number } | undefined
    rules(): string[]
    changes(): { rows: string[]; picked: string[] }
  }
  state(): {
    tick: number
    outcome: string | null
    game: { score: number; ticksLeft: number }
    entities?: Record<string, unknown>[]
  }
  hash(): string
  hud(): { values: string[]; sets: number }
  loaded: string | null
  gain(bus: string): number
  stats(): { ticks: number }
  feed(inputs: unknown): void
  feedRuns(runs: unknown): void
  send(event: string): void
  screen(): string
}
declare global {
  interface Window {
    ['__automata']: Automata
  }
}

type Worker = { built: string; url: string }
export const test = base.extend<{ game: string; shortGame: string }, { served: Worker }>({
  served: [
    // oxlint-disable-next-line no-empty-pattern -- Playwright reads the fixtures a function wants from its first argument
    async ({}, use) => {
      const built = await buildTestGame()
      setRoundSeconds(built)
      const server = await serve(built)
      await use({ built, url: server.url })
      await server.close()
    },
    { scope: 'worker' },
  ],
  game: async ({ served }, use) => use(served.url),
  shortGame: async ({ served }, use) => {
    const copy = await ownCopy(served.built)
    setRoundSeconds(copy.dir, 6)
    await use(copy.url)
    await copy.close()
  },
})
export { expect }

/**
 * Opens the game at `url` and waits until the first frame is on the screen. Unless `asks` is 'left', it then answers
 * what the page asks before the first screen the way a player would: Go on (the browser's English is picked), OK to the flashing-lights warning, "Play
 * upright anyway" on a phone held upright, and closes the pop-ups (the headless browser draws without a graphics card).
 */
export async function open(page: Page, url: string, query = '', asks: 'answered' | 'left' = 'answered'): Promise<void> {
  const heard: string[] = []
  page.on('console', (message) => heard.push(`${message.type()}: ${message.text()}`))
  page.on('pageerror', (error) => heard.push(`error: ${error.message}`))
  page.on('requestfailed', (request) => heard.push(`failed: ${request.url()}`))
  await page.goto(`${url}${query}`)
  try {
    await page.waitForFunction(() => window['__automata']?.ready === true, undefined, { timeout: 20_000 })
  } catch {
    const words = await page.evaluate(() => document.body.innerText.slice(0, 300)).catch(() => '(no page)')
    throw new Error(
      `The game never got its first frame on the screen. The page said "${words}". Heard: ${heard.join(' | ')}`,
    )
  }
  if (asks === 'answered') await answerStartup(page)
}

/** Answers each start-up question as it shows, until the first screen is up and nothing waits over it. */
export async function answerStartup(page: Page): Promise<void> {
  const shell = page.locator('.automata-shell')
  for (let tries = 0; tries < 40; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one question at a time, looking after each
    const now = await page.evaluate(() => ({
      started: window['__automata'].started,
      screen: window['__automata'].screen(),
      modal: document.querySelector('.automata-shell .modal button.primary')?.textContent?.trim() ?? null,
    }))
    if (now.modal) {
      // oxlint-disable-next-line no-await-in-loop
      await pressQuietly(shell.locator('.modal button.primary'))
    } else if (now.screen === 'pick-language') {
      // oxlint-disable-next-line no-await-in-loop
      await pressQuietly(shell.getByRole('button', { name: 'Go on', exact: true }))
    } else if (now.started) {
      // oxlint-disable-next-line no-await-in-loop
      await closePopups(page)
      return
    }
    // oxlint-disable-next-line no-await-in-loop
    await frames(page, 2)
  }
  throw new Error(
    `The start-up questions never ended; the game showed "${await page.evaluate(() => window['__automata'].screen())}".`,
  )
}

/** After a reload: waits for the first frame, then answers what the page asks again (the sideways prompt is per visit). */
export async function reopened(page: Page): Promise<void> {
  await page.waitForFunction(() => window['__automata']?.ready === true)
  await answerStartup(page)
}

/**
 * Presses a button with no mouse, touch or key, so answering the start-up questions leaves nothing behind: the
 * screens show the keys' names until the journey itself clicks, taps, types or uses a pad, as on a fresh visit (a key
 * would also skip the splash).
 */
async function pressQuietly(button: Locator): Promise<void> {
  await button.dispatchEvent('click')
}

/** Closes every pop-up showing now. */
async function closePopups(page: Page): Promise<void> {
  const close = page.locator('.automata-shell .popups button.close')
  // oxlint-disable-next-line no-await-in-loop -- each close moves the rest
  while ((await close.count()) > 0) await pressQuietly(close.first())
}

/** Waits until the game shows the screen `name`; when it never does, says which screen it showed instead. */
export async function screenIs(page: Page, name: string): Promise<void> {
  try {
    await page.waitForFunction((n) => window['__automata'].screen() === n, name, { timeout: 15_000 })
  } catch {
    const shown = await page.evaluate(() => window['__automata'].screen())
    throw new Error(`Waited for the screen "${name}" but the game showed "${shown}".`)
  }
}

/** A copy of the built game served on its own, for a test that changes its files. */
export async function ownCopy(built: string): Promise<{ dir: string; url: string; close(): Promise<void> }> {
  const dir = copyOf(built)
  return { dir, ...(await serve(dir)) }
}

/** Changes one JSON file of a copied game in place: `change` gets the file and gives back what it becomes. */
export function changeFile(dir: string, path: string, change: (file: Record<string, unknown>) => unknown): void {
  const at = join(dir, path)
  writeFileSync(at, JSON.stringify(change(JSON.parse(readFileSync(at, 'utf8')) as Record<string, unknown>)))
}

/**
 * A copy of the game with a `page` file holding `page`, shown on a web page as an example is. It starts in play unless
 * `start` keeps the game's own start (the menu, after the splash); `actions` puts these actions in its controls file.
 */
export async function framed(
  built: string,
  page: Record<string, unknown>,
  options: { start?: 'play' | 'own'; actions?: unknown[] } = {},
): Promise<{ dir: string; url: string; close(): Promise<void> }> {
  const copy = await ownCopy(built)
  writeFileSync(join(copy.dir, 'config/page.json'), JSON.stringify({ format: 1, id: 'page', kind: 'page', ...page }))
  const listPath = join(copy.dir, 'automata.json')
  const list = JSON.parse(readFileSync(listPath, 'utf8')) as { start: string; content: unknown[] }
  if (options.start !== 'own') list.start = 'play'
  list.content.push({ id: 'page', kind: 'page', path: 'config/page.json' })
  writeFileSync(listPath, JSON.stringify(list))
  if (options.actions) {
    const controlsPath = join(copy.dir, 'config/controls.json')
    const controls = JSON.parse(readFileSync(controlsPath, 'utf8')) as { actions: unknown[] }
    controls.actions = options.actions
    writeFileSync(controlsPath, JSON.stringify(controls))
  }
  return copy
}

/**
 * Presses a button the way this profile does: by touch where there is touch, by keys otherwise (arrows move focus
 * along the buttons, Enter presses).
 */
export async function choose(page: Page, name: string): Promise<void> {
  const button = page.getByRole('button', { name, exact: true })
  const touch = await page.evaluate(() => 'ontouchstart' in window)
  if (touch) {
    await still(page)
    return button.tap()
  }
  await button.waitFor()
  for (let tries = 0; tries < 12; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one key at a time, looking after each
    const focused = await focusedName(page)
    if (focused.startsWith(name) || focused.startsWith(`‹ ${name}`)) return page.keyboard.press('Enter')
    // oxlint-disable-next-line no-await-in-loop
    await page.keyboard.press('ArrowDown')
  }
  throw new Error(`The button "${name}" could not be reached with the arrow keys.`)
}

/**
 * Waits until no screen is sliding in. On a phone a screen rises from the bottom, so a tap aimed while it moves lands on
 * the button below; a busy computer can let that past Playwright's own check that the button stands still.
 */
const still = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))

/** Pauses the way this profile does: a tap on the pause button, or the Esc key. */
export async function pause(page: Page): Promise<void> {
  const touch = await page.evaluate(() => 'ontouchstart' in window)
  if (touch) return page.getByRole('button', { name: 'Pause', exact: true }).tap()
  return page.keyboard.press('Escape')
}

/** Holds a finger on a point of the game, so the white square walks to it. */
export const walkTo = (page: Page, x: number, y: number): Promise<void> =>
  page.evaluate(([px, py]) => window['__automata'].feed([{ down: ['pointer'], sticks: { pointer: [px, py] } }]), [x, y])

/** One player of the test game: where its square is, and how many ticks it has held Jump. */
export type Body = { x: number; y: number; jumping: number }

/**
 * The test game's players, read from its entities (the world, not the store), in player order: player 1 first.
 * Each player is an entity with `player` (its number and how long it held Jump) and `position2D`.
 */
export const players = (page: Page): Promise<Body[]> =>
  page.evaluate(() => {
    type Player = { player?: { number: number; jumping: number }; position2D?: { x: number; y: number } }
    const things = (window['__automata'].state().entities ?? []) as Player[]
    return things
      .filter((thing) => thing.player !== undefined && thing.position2D !== undefined)
      .toSorted((first, second) => (first.player?.number ?? 0) - (second.player?.number ?? 0))
      .map((thing) => ({
        x: thing.position2D?.x ?? 0,
        y: thing.position2D?.y ?? 0,
        jumping: thing.player?.jumping ?? 0,
      }))
  })

/** On the saves screen, loads the newest save: the main button, first in the list. */
export async function continueNewest(page: Page): Promise<void> {
  await choose(page, 'Continue')
  await screenIs(page, 'saves')
  const newest = page.locator('button.item.save.primary')
  const touch = await page.evaluate(() => 'ontouchstart' in window)
  if (touch) return newest.tap()
  await newest.focus()
  await page.keyboard.press('Enter')
}

/** How a journey drives the game: by touch alone, by a pad alone (the stand-in below) or by keys alone. */
export type Way = 'touch' | 'pad' | 'keys'

/**
 * Puts a stand-in pad in the page before the game starts: `navigator.getGamepads()` answers with it, and the test
 * presses its buttons through `window.__pad`. The standard layout: A is 0, B is 1, Start is 9, the d-pad 12 to 15.
 */
export async function padStandIn(page: Page, connected = true): Promise<void> {
  await page.addInitScript((on) => {
    const pad = {
      id: 'stand-in pad',
      index: 0,
      connected: on,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    }
    Object.assign(window, { __pad: pad })
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad.connected ? pad : null, null, null, null] })
  }, connected)
}

/** Waits until the page has drawn `frames` more frames, so a pad's state has been read. */
export const frames = (page: Page, count = 3): Promise<void> =>
  page.evaluate(
    (n) =>
      new Promise<void>((done) => {
        let left = n
        const next = (): void => (--left <= 0 ? done() : void requestAnimationFrame(next))
        requestAnimationFrame(next)
      }),
    count,
  )

/** Holds (or lets go of) one of the stand-in pad's buttons. */
export async function padHold(page: Page, button: number, down: boolean): Promise<void> {
  await page.evaluate(
    ([b, d]) => {
      const pad = (window as unknown as Record<string, { buttons: { pressed: boolean; value: number }[] }>)['__pad']
      if (!pad) return
      const one = pad.buttons[b as number]
      if (one) Object.assign(one, { pressed: d, value: d ? 1 : 0 })
    },
    [button, down] as const,
  )
  await frames(page)
}

/** Pushes the stand-in pad's left stick to `x`, `y` (each from -1 to 1), and waits for the pad to be read. */
export async function stickPush(page: Page, x: number, y: number): Promise<void> {
  await page.evaluate(
    ([px, py]) => {
      const pad = (window as unknown as Record<string, { axes: number[] }>)['__pad']
      if (pad) pad.axes = [px ?? 0, py ?? 0, 0, 0]
    },
    [x, y] as const,
  )
  await frames(page)
}

/** Unplugs the stand-in pad (or plugs it back in). */
export async function unplug(page: Page, gone = true): Promise<void> {
  await page.evaluate((off) => {
    const pad = (window as unknown as Record<string, { connected: boolean }>)['__pad']
    if (pad) pad.connected = !off
  }, gone)
  await frames(page)
}

/** Presses and lets go of one of the stand-in pad's buttons. */
export async function padPress(page: Page, button: number): Promise<void> {
  await padHold(page, button, true)
  await padHold(page, button, false)
}

/**
 * What a person reads as the name of the part that has focus: its own label, else its words. Nothing, while the page
 * itself has the focus (a screen or dialog gives it a frame late): the page's words are every word on it, and they can
 * begin with the name sought ("Leave the game?" for "Leave"), so Enter would press nothing.
 */
const focusedName = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const e = document.activeElement
    if (!e || e === document.body || e === document.documentElement) return ''
    return (e.getAttribute('aria-label') ?? e.textContent ?? '').replace(/\s+/g, ' ').trim()
  })

/**
 * Presses the part whose name starts with `name` the way `way` does: a tap; or the d-pad down until it has focus and
 * then A; or the down arrow until it has focus and then Enter.
 */
export async function pressBy(page: Page, way: Way, name: string | RegExp): Promise<void> {
  if (way === 'touch') {
    const all = page.locator('.automata-shell button, .automata-shell [role=button]')
    const names = await all.evaluateAll((parts) =>
      parts.map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').replace(/\s+/g, ' ').trim()),
    )
    const at = names.findIndex((text) => named(text, name))
    if (at < 0) throw new Error(`Nothing to tap is called "${String(name)}". There is: ${names.join(' | ')}`)
    await still(page)
    return all.nth(at).tap()
  }
  await focusBy(page, way, name)
  return way === 'pad' ? padPress(page, 0) : page.keyboard.press('Enter')
}

const named = (text: string, name: string | RegExp): boolean =>
  typeof name === 'string' ? text === name || text.startsWith(`${name} `) || text === `‹ ${name}` : name.test(text)

/** Moves the focus to the part whose name starts with `name`: the d-pad down, or the down arrow, until it is there. */
export async function focusBy(page: Page, way: 'pad' | 'keys', name: string | RegExp): Promise<void> {
  for (let tries = 0; tries < 16; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one step at a time, looking after each
    if (named(await focusedName(page), name)) return
    // oxlint-disable-next-line no-await-in-loop
    await (way === 'pad' ? padPress(page, 13) : page.keyboard.press('ArrowDown'))
  }
  throw new Error(`"${String(name)}" could not be reached by ${way}; the focus was on "${await focusedName(page)}".`)
}

/** Goes back a screen the way `way` does: the Back button, B, or Esc. */
export async function backBy(page: Page, way: Way): Promise<void> {
  if (way === 'touch') return pressBy(page, way, 'Back')
  return way === 'pad' ? padPress(page, 1) : page.keyboard.press('Escape')
}

/** The settings as the game keeps them in the browser. */
export const keptSettings = (page: Page): Promise<Record<string, unknown>> =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('automata:test-game:settings') ?? '{}') as Record<string, unknown>,
  )

/** One look at the running game: when it was taken, the words of every hud chip, and the picture. */
export type Look = { at: number; chips: Record<string, string>; shot: Buffer }

/**
 * Looks at the running game twice, in real time: `first` ms from now and again `apart` ms later, so anything that
 * should change while it plays (a timer, a score, something moving) can be seen changing. One picture half a second in
 * cannot tell a timer that counts down from one that is stuck (owner rule, 2026-12-02). Both pictures go on the test's
 * report, named `<name>-1` and `<name>-2`. Never use with an installed clock that is paused: real time must pass.
 */
export async function looksApart(
  page: Page,
  name: string,
  { first = 500, apart = 3000 }: { first?: number; apart?: number } = {},
): Promise<[Look, Look]> {
  const start = Date.now()
  const look = async (wait: number, n: number): Promise<Look> => {
    // oxlint-disable-next-line no-await-in-loop -- real time must pass; a timeout can wake a millisecond early
    while (Date.now() - start < wait) await page.waitForTimeout(Math.max(1, wait - (Date.now() - start)))
    const at = Date.now() - start
    const chips = await page
      .locator('.hud .chip[aria-label]')
      .evaluateAll((all) =>
        Object.fromEntries(
          all.map((chip) => [
            chip.getAttribute('aria-label') ?? '',
            chip.querySelector('b')?.textContent?.trim() ?? '',
          ]),
        ),
      )
    const shot = await page.screenshot()
    await base.info().attach(`${name}-${n}`, { body: shot, contentType: 'image/png' })
    return { at, chips, shot }
  }
  const one = await look(first, 1)
  const two = await look(one.at + apart, 2)
  return [one, two]
}

/**
 * Opens the drop-down whose heading says `name` (step 8: Accessibility and Controls fold), unless it is open already,
 * and waits until its rows are on the page: by a bare click event, which leaves the device the page last saw as it was
 * (a real click would make the key caps show the mouse), or the way `way` presses (`pressBy`). The one way a test
 * reaches a row inside a drop-down.
 */
export async function openSection(page: Page, name: string, way?: Way): Promise<void> {
  const heading = page.locator('.automata-shell [data-fold]').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) })
  if ((await heading.getAttribute('data-fold')) === 'closed')
    await (way === undefined ? heading.dispatchEvent('click') : pressBy(page, way, name))
  await expect(heading).toHaveAttribute('data-fold', 'open')
}

/**
 * A pop-up with no button leaves after 5 seconds. Here it stays, as for a player who has not read it yet, so each
 * screen is measured with it up.
 */
export const noticeStays = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    const later = window.setTimeout
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) =>
      ms === 5000 ? 0 : later(run, ms, ...rest)) as typeof window.setTimeout
  })

/** The buttons of the screen showing, each with where it is and whether all of it shows without scrolling. */
export const buttonsNow = (page: Page) =>
  page.evaluate(() => {
    const list = document.querySelector('.automata-shell .view .items')?.getBoundingClientRect()
    const stage = document.querySelector('.automata-shell')?.getBoundingClientRect()
    return [...document.querySelectorAll('.automata-shell .view .items button')].map((button) => {
      const box = button.getBoundingClientRect()
      const inside = (outer?: DOMRect): boolean =>
        !outer ||
        (box.top >= outer.top - 1 &&
          box.bottom <= outer.bottom + 1 &&
          box.left >= outer.left - 1 &&
          box.right <= outer.right + 1)
      const label = button.querySelector('.lbl') ?? button
      let broken = label.scrollWidth > label.clientWidth + 1
      const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
      for (let text = walker.nextNode(); text; text = walker.nextNode())
        for (const word of (text.textContent ?? '').matchAll(/\S+/g)) {
          // Japanese and Chinese have no spaces and break between any two letters, as their readers expect.
          if (/[\u3040-\u30ff\u3400-\u9fff]/.test(word[0])) continue
          const range = document.createRange()
          range.setStart(text, word.index)
          range.setEnd(text, word.index + word[0].length)
          if (
            new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4))).size > 1
          )
            broken = true
        }
      return {
        name: (button.textContent ?? '').replace(/[›\s]+/g, ' ').trim(),
        left: Math.round(box.left),
        top: Math.round(box.top),
        width: Math.round(box.width),
        seen: inside(list) && inside(stage),
        broken,
      }
    })
  })

/**
 * A stand-in pop-up for the journeys that check where a pop-up goes (the "may run slowly" notice was one until step
 * 10a made it a full-screen page). It says the old notice's own words, in the page's language, as the first screen
 * shows on every load, the way the notice did, so every check that met the notice meets the same words. The test
 * game says it (`standInPopup` in its `main.ts`); a word the shell does not have shows as it is written.
 */
const oldNoticeWords: Record<string, string> = {
  en: 'This device has no graphics card the game can use, so it may run slowly.',
  es: 'Este aparato no tiene una tarjeta gráfica que el juego pueda usar, así que puede ir lento.',
  pt: 'Este aparelho não tem uma placa de vídeo que o jogo possa usar, então ele pode ficar lento.',
  ja: 'この端末にはゲームが使えるグラフィックカードがないため、動きが遅くなるかもしれません。',
  zh: '这台设备没有游戏能用的显卡，所以可能会比较慢。',
  ko: '이 기기에는 게임이 쓸 수 있는 그래픽 카드가 없어서 느릴 수 있어요.',
}
export const standInPopup = (page: Page): Promise<unknown> =>
  page.addInitScript((words) => Object.assign(globalThis, { standInPopup: words }), oldNoticeWords)

/** WebGL names a software renderer, as on a device with no graphics card, so the slow-device page shows everywhere. */
export const noGraphicsCard = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    const renderer = 0x92_46
    const proto = WebGLRenderingContext.prototype
    const parameter = proto.getParameter
    const extension = proto.getExtension
    proto.getParameter = function getParameter(this: WebGLRenderingContext, name: number) {
      return name === renderer ? 'SwiftShader' : parameter.call(this, name)
    } as typeof parameter
    proto.getExtension = function getExtension(this: WebGLRenderingContext, name: string) {
      const found = extension.call(this, name as 'WEBGL_multi_draw')
      return found ?? (name === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: renderer } : null)
    } as typeof extension
  })

/**
 * Step 10c: the test game's six buttons after its stick, for the cases that count six (the rest keep the one Jump).
 * "Spellcasting" (Spanish "Lanzamientos") is the twelve-letter word that shows only its first letter on its button.
 */
export const sixButtons = [
  {
    id: 'move',
    label: 'move',
    kind: 'stick',
    keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
    pad: ['stick:left', 'dpad'],
  },
  { id: 'jump', label: 'jump', kind: 'button', keys: ['Space'], pad: ['button:0'], canTap: true },
  { id: 'run', label: 'run', kind: 'button', keys: ['ShiftLeft'], pad: ['button:1'] },
  { id: 'dash', label: 'dash', kind: 'button', keys: ['KeyQ'], pad: ['button:2'] },
  { id: 'skill', label: 'skill', kind: 'button', keys: ['KeyE'], pad: ['button:3'] },
  { id: 'block', label: 'block', kind: 'button', keys: ['KeyR'], pad: ['button:4'] },
  { id: 'spellcasting', label: 'spellcasting', kind: 'button', keys: ['KeyF'], pad: ['button:5'] },
]

/** A copy of the built test game with `sixButtons` in its controls file. */
export async function withSixButtons(built: string): Promise<{ dir: string; url: string; close(): Promise<void> }> {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'config/controls.json', (file) => ({ ...file, actions: sixButtons }))
  return copy
}
