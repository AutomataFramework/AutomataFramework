import { stateMachine } from '@automataframework/core'
import { atom } from 'nanostores'
import type { GamePort, GameScreen } from '../host/host.ts'

export function createGameScreens(parts: {
  holders: GamePort['holders']
  allowed(): boolean
  tabs(id: string): number
}) {
  const { holders } = parts
  const open = atom<GameScreen | null>(null)
  const depth = atom(0)
  const selected = atom(0)
  const stack = ['play']
  const machine = stateMachine<undefined>({ play: {}, screen: {}, card: {} })
  function back() {
    if (!machine.pop(stack, undefined)) return
    depth.set(stack.length - 1)
    if (stack.length === 1) {
      const screen = open.get()
      open.set(null)
      holders.set(screen?.type === 'select' ? 'select' : 'screen', false)
    }
  }
  function close() {
    while (stack.length > 1) back()
  }
  return {
    holders,
    open,
    depth,
    selected,
    back,
    close,
    show(screen: GameScreen) {
      if (!parts.allowed()) return false
      close()
      machine.push(stack, 'screen', undefined)
      selected.set(0)
      holders.set(screen.type === 'select' ? 'select' : 'screen', true)
      open.set(screen)
      depth.set(1)
      return true
    },
    card() {
      if (stack.length !== 2) return
      machine.push(stack, 'card', undefined)
      depth.set(2)
    },
    pickTab(index: number) {
      const screen = open.get()
      if (screen?.type === 'select' && stack.length === 2 && index >= 0 && index < parts.tabs(screen.id))
        selected.set(index)
    },
    tab(step: 1 | -1) {
      const screen = open.get()
      if (screen?.type !== 'select' || stack.length !== 2) return
      const count = parts.tabs(screen.id)
      if (count) selected.set((selected.get() + step + count) % count)
    },
  }
}
