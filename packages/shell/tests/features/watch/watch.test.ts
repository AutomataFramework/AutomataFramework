import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import { createViewer } from '../../../src/features/replay/viewer.ts'
import { wireReplay } from '../../../src/features/watch/watch.ts'

// Leave the next frame pending so these tests see what the first draw will see.
Object.assign(globalThis, { requestAnimationFrame: () => 1 })

/** The page's side of a replay, with stand-ins for the parts it reads. */
function wired(offersSpeed: boolean, view: 'screen' | 'replay' = 'screen') {
  const kept = { gameSpeed: 50, motion: 0 }
  const parts = {
    navigator: { view: atom({ kind: view }), hud: atom(undefined) },
    clearHud: () => undefined,
    session: { slow: () => 1, same: () => null, debugSpeed: atom(1), state: () => ({ tick: 7 }) },
    turning: atom(false),
    viewer: { mode: atom('playing'), speed: atom('fast'), at: atom({ first: 0, now: 7, last: 90 }) },
    settings: { get: (name: string) => kept[name as keyof typeof kept] },
    fit: () => undefined,
    offersSpeed,
  }
  return wireReplay(parts as unknown as Parameters<typeof wireReplay>[0])
}

test('Game speed counts only in a game that offers its slider', () => {
  expect(wired(true).speed()).toBe(0.5)
  expect(wired(false).speed()).toBe(1)
})

test("in a replay the replay's own speed counts, and replay() reads the moment shown", () => {
  expect(wired(true, 'replay').speed()).toBe(2)
  expect(wired(true, 'replay').replay()).toEqual({ tick: 7, first: 0, last: 90, speed: 'fast', same: null })
  expect(wired(true).replay()).toBeNull()
})

test('G6, G7: bare play and replay clear the previous HUD before the next frame, screens keep it', () => {
  const view = atom({ kind: 'screen' })
  const hud = atom<object | undefined>({})
  const cleared: string[] = []
  wireReplay({
    navigator: { view, hud },
    turning: atom(false),
    viewer: createViewer(() => {}),
    clearHud: () => cleared.push(view.get().kind),
    fit: () => undefined,
  } as unknown as Parameters<typeof wireReplay>[0])
  view.set({ kind: 'play' })
  view.set({ kind: 'replay' })
  hud.set(undefined)
  view.set({ kind: 'screen' })
  view.set({ kind: 'ask' })
  expect(cleared).toEqual([])
  view.set({ kind: 'play' })
  expect(cleared).toEqual(['play'])
  view.set({ kind: 'screen' })
  view.set({ kind: 'replay' })
  expect(cleared).toEqual(['play', 'replay'])
})

test('turning resumes only a replay that was playing, including one restored by a cancelled save', () => {
  const viewer = createViewer(() => {})
  const turning = atom(false)
  wireReplay({
    navigator: { view: atom({ kind: 'replay' }), hud: atom({}) },
    turning,
    viewer,
  } as unknown as Parameters<typeof wireReplay>[0])
  turning.set(true)
  turning.set(false)
  expect(viewer.mode.get()).toBe('paused')
  turning.set(true)
  viewer.mode.set('playing')
  expect(viewer.mode.get()).toBe('paused')
  turning.set(false)
  expect(viewer.mode.get()).toBe('playing')
})
