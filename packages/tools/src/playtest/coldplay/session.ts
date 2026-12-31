import {
  type Controls,
  type FolderFiles,
  type Play,
  defaultBindings,
  type Inputs,
  secondsFromTicks,
  ticksFromSeconds,
} from '@automataframework/core'
import { readInputs } from '@automataframework/core/browser'
import type { Page } from 'playwright-core'
import type { GameWindow } from '../../game-browser/open.ts'
import { answerRequired, type ColdStep, type Journal, type Move, type Reflection, writeReport } from './report.ts'

type Game = GameWindow['__automata'] & { hud?(): { values: string[] } }
export type Action = { move?: Move; reflection?: Reflection; end?: boolean }

async function picture(page: Page) {
  return page.evaluate(() => {
    const game = (window as unknown as { __automata: Game })['__automata']
    const state = game.state() as ReturnType<Game['state']> & { outcome?: string }
    const screen = game.screen?.()
    return {
      tick: state?.tick ?? 0,
      hash: game.hash?.() ?? '',
      hud: game.hud?.().values ?? [],
      failed: state?.outcome === 'lose' || (state?.outcome !== 'win' && ['end', 'lose'].includes(screen ?? '')),
    }
  })
}

// Mirror device events through the game's default bindings. The page itself only gets real input.
async function recorder(files: FolderFiles, seed: number, page: Page) {
  const lastKey = await page.evaluateHandle(() => {
    let code = ''
    window.addEventListener(
      'keydown',
      (event) => {
        code = event.code
      },
      true,
    )
    return () => code
  })
  const read = async (name: string) => JSON.parse(new TextDecoder().decode(await files.read('dist/' + name)))
  const manifest = await read('automata.json').catch(() => ({}))
  const path = manifest.content?.find((entry: { kind: string }) => entry.kind === 'controls')?.path
  const controls: Controls = path ? await read(path) : { format: 2, id: 'controls', actions: [], players: [] }
  const events = new EventTarget()
  const reader = readInputs(controls, defaultBindings(controls), { events, pads: () => [] })
  const button = controls.actions.filter((action) => action.kind === 'button' && action.touch !== false)
  const play: Play = {
    format: 1,
    id: 'coldplay',
    game: manifest.id ?? 'game',
    build: '',
    players: 1,
    seed,
    runs: [],
    end: { tick: 0, hash: '' },
  }
  const key = (type: string, code: string) => events.dispatchEvent(Object.assign(new Event(type), { code }))
  function note(end: Play['end']) {
    if (end.tick < play.end.tick) play.runs = []
    const first = play.runs.length ? play.end.tick : 0
    let previous: Inputs | undefined
    for (let tick = first; tick < end.tick; tick++) {
      const inputs = reader.read()
      if (JSON.stringify(inputs) === JSON.stringify(previous)) play.runs.at(-1)![0]++
      else play.runs.push([1, inputs])
      previous = inputs
    }
    play.end = end
  }
  async function send(move: Move, phone: boolean, remaining: number) {
    if (move.tap) {
      const [x, y] = move.tap.split(',').map(Number) as [number, number]
      const index = await page.evaluate(
        ([left, top]) => {
          const pad = document.elementFromPoint(left, top)?.closest('button.pad.button')
          return pad ? [...document.querySelectorAll('button.pad.button')].indexOf(pad) : -1
        },
        [x, y] as const,
      )
      const action = button[index]
      if (action) {
        reader.touch(action.id, true)
        reader.touch(action.id, false)
      }
      if (phone) await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y)
    }
    let code = ''
    if (move.key) {
      await page.keyboard.down(move.key)
      code = await lastKey.evaluate((readCode) => readCode())
      key('keydown', code)
    }
    try {
      let spent = 0
      let result
      // A virtual animation frame lasts 16 ms. Recheck before the last tick so a long hold cannot skip a prompt.
      const limit = play.end.tick + remaining
      do {
        const duration = Math.min(move.milliseconds - spent, remaining * 16)
        spent += duration
        // oxlint-disable-next-line no-await-in-loop -- step only up to the next checkpoint
        await page.clock.runFor(duration)
        // oxlint-disable-next-line no-await-in-loop -- the game's clock may stop on a menu
        result = await picture(page)
        remaining = limit - result.tick
      } while (remaining > 0 && spent < move.milliseconds && !result.failed && result.tick > play.end.tick)
      move.milliseconds = spent
      if (!result.tick) reader.forget()
      note({ tick: result.tick, hash: result.hash })
      return result
    } finally {
      if (move.key) {
        await page.keyboard.up(move.key)
        key('keyup', code)
      }
    }
  }
  return { play, send }
}

export async function sessionOf(
  page: Page,
  files: FolderFiles,
  folder: string,
  session: string,
  seed: number,
  phone: boolean,
) {
  const { play, send } = await recorder(files, seed, page)
  const journal: Journal = { frames: [], inputs: [], reflections: [], play }
  const pending: NonNullable<ColdStep['ask']>[] = []
  let elapsed = 0
  let checkpoint = ticksFromSeconds(20)
  const duration = ticksFromSeconds(90)
  let current = await picture(page)
  play.end = { tick: current.tick, hash: current.hash }
  if (current.failed) pending.push('failure')
  let started = current.tick > 0
  let neverStarted = false
  const deadline = setTimeout(() => {
    neverStarted = !started
  }, 20_000)
  deadline.unref()
  const finish = () => writeReport(files, folder, journal, neverStarted)
  async function capture(ended: boolean): Promise<ColdStep> {
    const frame = folder + '/' + String(journal.frames.length).padStart(4, '0') + '.png'
    await files.writeWhole(frame, await page.screenshot({ scale: 'css' }))
    const snapshot = {
      session,
      frame,
      hud: current.hud,
      seconds: secondsFromTicks(elapsed),
      ask: pending[0] ?? null,
      ended,
    }
    journal.frames.push(snapshot)
    return snapshot
  }
  async function step({ move, reflection, end }: Action) {
    const last = journal.frames.at(-1)!
    if (pending.length && !reflection) return answerRequired
    if (reflection) {
      const ask = pending.shift() ?? null
      journal.reflections.push({ ...reflection, frame: last.frame, seconds: last.seconds, ask, tick: current.tick })
      if (pending.length || (!move && !end)) return { ...last, ask: pending[0] ?? null }
    }
    if (move) {
      const input = { ...move }
      const before = current
      const prior = { ...play }
      current = await send(input, phone, Math.min(checkpoint, duration) - elapsed)
      started ||= current.tick > 0
      journal.inputs.push(input)
      const restarted = current.tick < before.tick
      if (restarted) {
        const path = folder + '/play-' + journal.inputs.length + '.json'
        await files.writeWhole(path, Buffer.from(JSON.stringify(prior) + '\n'))
        for (const answer of journal.reflections) answer.play ??= path
      }
      elapsed += restarted ? current.tick : current.tick - before.tick
      if (current.failed && (restarted || !before.failed)) pending.push('failure')
      if (elapsed >= checkpoint) {
        pending.push('checkpoint')
        checkpoint += ticksFromSeconds(20)
      }
    }
    const ended = end || elapsed >= duration
    const result = move ? await capture(ended) : { ...last, ask: null, ended }
    if (ended) await finish()
    return result
  }
  return { first: await capture(false), step, finish }
}
