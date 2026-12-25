import { createFeed, createSimulationHost, createStats, newState, step, type Game } from '@automataframework/core'
import { createApi } from '../../../src/api/api.ts'
import { createEvents } from '../../../src/events/bus.ts'
import { expect, test } from 'bun:test'
import { deviceReports } from '../../../src/live/device/reports.ts'
import { reconnect, frameReports } from '../../../src/live/device/page.ts'

test('only authenticated reports print, cleaned and bounded per device and second', () => {
  const lines: string[] = []
  const timers: Array<() => void> = []
  const client = { socket: {} }
  const other = { socket: {} }
  const report = deviceReports(
    {
      guard: () => true,
      authorized: (socket) => socket === client.socket || socket === other.socket,
      say: (line) => lines.push(line),
    },
    (callback, delay) => {
      expect(delay).toBe(1000)
      timers.push(callback)
    },
  )
  const data = { label: '\x1b[31mphone\x1b[0m\n', message: 'hi\x00\r\x7f\x85' }
  report(data, { socket: {} })
  expect(lines).toHaveLength(0)
  report(data, client)
  expect(lines[0]).toBe('[phone] hi')
  report({ ...data, message: 'a'.repeat(5000) }, client)
  expect(Buffer.byteLength(lines[1]!)).toBe(4096)
  expect(lines[1]).toEndWith('…')
  for (let index = 2; index < 25; index++) report(data, client)
  expect(lines).toHaveLength(10)
  report({ ...data, message: '🌈'.repeat(2000) }, other)
  expect(lines).toHaveLength(11)
  expect(lines.at(-1)).not.toContain('�')
  for (const callback of timers) callback()
  expect(lines.slice(11)).toEqual(['[phone] Dropped 15 reports.'])
  report(data, client)
  expect(lines).toHaveLength(13)
})

test('reconnect waits through stale and closed listeners and holds Vite reload', async () => {
  let count = 0
  const navigated = Promise.withResolvers<string>()
  const request = async () => {
    if (++count === 1) return new Response(null, { status: 403 })
    if (count === 2) throw new Error('closed')
    return new Response(null, { status: 204 })
  }
  const pending = reconnect('new', request, navigated.resolve, async () => {})
  expect(await navigated.promise).toBe('new')
  expect(count).toBe(3)
  expect(await Promise.race([pending, Promise.resolve('held')])).toBe('held')
})

test('observing a running game reports the active backend without changing the play hash', () => {
  const lines: string[] = []
  const game: Game<{ score: number }> = {
    init: () => ({ score: 0 }),
    update(state) {
      state.game.score++
      return state
    },
  }
  function play(connected: boolean) {
    const own = createSimulationHost()
    const { api, setStage, setState } = createApi<{ score: number }>(own, createFeed(), createEvents())
    const state = newState(game, { players: 1, seed: 123 }, own)
    setState(state)
    setStage({ stats: createStats(() => 0).stats, rendererName: () => 'webgl' })
    api.ready = true
    const report = frameReports(
      0,
      () => api.stats().renderer,
      (message) => lines.push(message),
    )
    for (let tick = 1; tick <= 150; tick++) {
      step(game, state, [{ down: [], sticks: {} }])
      if (connected) report(tick * 20)
    }
    return api.hash()
  }
  expect(play(true)).toBe(play(false))
  expect(lines).toEqual(['WebGL2 50 FPS, median 20.0 ms'])
})
