import type { Play, Problem } from '@automataframework/core'
import { firstEvent, type FlowFile, type GameWindow, type Opened, type Replay } from './open.ts'
import { problem } from './problems.ts'

// oxlint-disable no-await-in-loop -- the next event or frame depends on the last one
/** Read the current screen again after each step. Startup dialogs can change it independently. */
export async function enterPlay(opened: Opened, flow: FlowFile | undefined, timeout = 15_000, beforeFirst = false) {
  const events: string[] = []
  const until = Date.now() + timeout
  let last: string | undefined
  let screen = ''
  do {
    const current = await opened.page.evaluate(() => {
      const game = (window as unknown as GameWindow)['__automata']
      const name = game.screen?.() ?? ''
      if (game.started === false)
        document
          .querySelector<HTMLButtonElement>('.automata-press-to-start, .automata-shell .modal button.primary')
          ?.click()
      return { name, started: game.started, tick: game.state()?.tick }
    })
    screen = current.name
    if (current.tick > 0 || (beforeFirst && current.started && flow?.screens[screen]?.play)) return events
    const start = current.started ? (flow ? firstEvent(flow, screen) : 'new-game') : undefined
    const event = screen === 'pick-language' ? 'language-picked' : start
    if (event && screen !== last) {
      const target = flow?.screens[screen]?.on?.[event]
      const sent = typeof target === 'object' ? [event, 'ask-yes'] : [event]
      events.push(...sent)
      await opened.page.evaluate((names) => {
        const game = (window as unknown as GameWindow)['__automata']
        for (const name of names) game.send?.(name)
      }, sent)
      last = screen
      if (beforeFirst) continue
    }
    if (opened.errors().length) break
    await opened.advance(16)
  } while (Date.now() < until)
  throw Error(`Could not enter play on "${screen}". Events tried: ${events.join(', ') || 'none'}.`)
}

export async function openAt(opened: Opened, { runs, tick = 1 }: { runs?: Play['runs'] | undefined; tick?: number }) {
  // The feed is consumed on the first simulation step, before enterPlay can observe tick one.
  if (runs)
    await opened.page.evaluate((inputs) => (window as unknown as GameWindow)['__automata'].feedRuns?.(inputs), runs)
  await enterPlay(opened, opened.flow, undefined, tick === 0)
  let last = { tick: -1, until: 0 }
  for (;;) {
    const state = await opened.page.evaluate(() => {
      const { tick: reached, seed } = (window as unknown as GameWindow)['__automata'].state()
      return { tick: reached, seed }
    })
    if (state.tick >= tick) return state
    if (state.tick > last.tick) last = { tick: state.tick, until: Date.now() + 60_000 + tick * 50 }
    if (Date.now() > last.until || opened.errors().length)
      throw Error(`Stopped at tick ${state.tick} before tick ${tick}.`)
    // A clock frame is 16 ms, just under one simulation tick. Stop short and read back before the last frame.
    await opened.advance(Math.min(1600, (tick - state.tick) * 16))
  }
}

export async function reach(opened: Opened, replay?: Replay, tick = 1, runs?: Play['runs']): Promise<Problem[]> {
  if (opened.errors().length) return []
  try {
    const actual = await openAt(opened, replay ?? { tick, runs })
    if (replay) {
      const hash = await opened.page.evaluate(() => (window as unknown as GameWindow)['__automata'].hash())
      if (hash !== replay.hash || actual.seed !== replay.seed || actual.tick !== replay.tick) {
        const expected = `${replay.hash} (seed ${replay.seed})`
        const got = `${hash} (seed ${actual.seed}, tick ${actual.tick})`
        return [problem(`Hash mismatch at tick ${replay.tick}. Expected ${expected}, got ${got}.`)]
      }
    }
    return []
  } catch (error) {
    return [problem(error instanceof Error ? error.message : String(error))]
  }
}
