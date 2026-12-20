import { atom } from 'nanostores'
import type { Inputs } from '@automataframework/core'
import type { SelectFile } from '../game-formats/formats.ts'
import type { PauseHolders } from '../pause-holders/holders.ts'
import type { GamePort } from '../host/host.ts'

export function wheelInput(
  feed: { wheel(player?: number): void },
  holders: PauseHolders,
  online: () => boolean,
  local: () => number,
  select: () => SelectFile | undefined,
  signal: () => void,
) {
  const player = atom<number | undefined>()
  let aiming = false,
    tapped = false,
    speed = 1,
    suppressed = false
  let listener: Parameters<GamePort['wheel']['listen']> | undefined
  function open(owner: number, touch: boolean) {
    const options = select()?.wheel
    if (!options || player.get() !== undefined || !holders.free()) return
    aiming = false
    tapped = touch
    feed.wheel(owner)
    player.set(owner)
    if (!online()) {
      speed = options.play === 'hold' ? 1 : (options.speed ?? 25) / 100
      holders.set('wheel', options.play === 'hold')
    }
    signal()
  }
  function finish(use: boolean) {
    const owner = player.get()
    if (owner === undefined) return
    if (use) listener?.[1](owner)
    suppressed = !tapped
    player.set(undefined)
    feed.wheel()
    speed = 1
    holders.set('wheel', false)
  }
  return {
    player,
    finish,
    speed: () => speed,
    tap: () => open(local(), true),
    listen(...callbacks: Parameters<GamePort['wheel']['listen']>) {
      listener = callbacks
      return () => {
        listener = undefined
      }
    },
    read(picked: number | undefined, inputs: Inputs) {
      if (picked === undefined) suppressed = false
      if (picked !== undefined && !suppressed) open(picked, false)
      const owner = player.get()
      if (owner === undefined) return
      const input = inputs[owner]
      if (!input || input.away) return finish(false)
      if (!tapped && picked !== owner) {
        finish(true)
        suppressed = false
        return
      }
      const stick = Object.entries(input.sticks).find(([name]) => name !== 'pointer')?.[1]
      if (stick || aiming) listener?.[0](stick?.[0] ?? 0, stick?.[1] ?? 0)
      aiming = !!stick
    },
  }
}
