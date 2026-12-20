import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import { type Game, createContext, createFeed, newState, provide } from '@automataframework/core'
import { playInput } from '../../../src/features/play-input/input.ts'
import { createEvents } from '../../../src/features/bus/bus.ts'
import { wireGame } from '../../../src/features/game-port/game.ts'
import { commandFeed } from '../../../src/features/play-input/commands.ts'
import { createPauseHolders } from '../../../src/features/pause-holders/holders.ts'
import { createGameScreens } from '../../../src/features/select-stack/screens.ts'
import { storyPort } from '../../../src/features/story-port/story.ts'
import type { View } from '../../../src/features/host/host.ts'

test('CAM-30 only an unexpected lock loss during play pauses', () => {
  Object.assign(globalThis, { window: new EventTarget() })
  const view = atom<View>({ kind: 'play' })
  let pauses = 0
  let losses = 0
  const ownerDocument = Object.assign(new EventTarget(), {
    pointerLockElement: null as HTMLCanvasElement | null,
    exitPointerLock() {
      change(null)
    },
  })
  function change(element: HTMLCanvasElement | null) {
    ownerDocument.pointerLockElement = element
    ownerDocument.dispatchEvent(new Event('pointerlockchange'))
  }
  const canvas = Object.assign(new EventTarget(), { ownerDocument }) as unknown as HTMLCanvasElement
  const { reader } = playInput(
    { canvas, pointAt: () => [0, 0] },
    { format: 1, id: 'yard', actions: [], players: [{}] },
    [],
    undefined,
    {
      playing() {
        losses++
        return view.get().kind === 'play'
      },
      send() {
        pauses++
      },
    },
  )
  reader!.inPlay(true)
  change(canvas)
  change(null)
  change(null)
  expect(pauses).toBe(1)
  const otherViews: View[] = [
    { kind: 'none' },
    { kind: 'replay' },
    { kind: 'ask', word: 'leave' },
    { kind: 'screen', screen: { id: 'pause', kind: 'screen', format: 1, items: [] } },
  ]
  for (const other of otherViews) {
    view.set(other)
    change(canvas)
    change(null)
  }
  expect(pauses).toBe(1)
  expect(losses).toBe(1 + otherViews.length)
  view.set({ kind: 'play' })
  const own = createContext()
  const game: Game<number> = { init: () => 0, update: (state) => state }
  const state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  const holders = createPauseHolders()
  const screens = createGameScreens({ holders, allowed: () => true, tabs: () => 1 })
  const story = storyPort()
  wireGame({
    own,
    game,
    view,
    story,
    screens,
    feed: commandFeed(createFeed(), { own, holders }),
    events: createEvents(),
    page: {},
    select: () => undefined,
    session: { reader, online: undefined, playSaved: atom(true), state: () => state },
  })
  change(canvas)
  screens.show({ type: 'shop', id: 'shop', player: 0 })
  expect(ownerDocument.pointerLockElement).toBeNull()
  screens.close()
  change(canvas)
  expect(ownerDocument.pointerLockElement).toBe(canvas)
  story.talk.set({ player: 0, talk: { file: 'story', card: 'hello', line: 0, speaker: 'guide', words: 'Hello' } })
  expect(ownerDocument.pointerLockElement).toBeNull()
  expect(losses).toBe(1 + otherViews.length)
  expect(pauses).toBe(1)
  reader!.stop()
})
