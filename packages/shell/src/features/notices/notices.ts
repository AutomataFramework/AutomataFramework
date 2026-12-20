import type { Popup as Message } from '@automataframework/core'
import type { RingRoom } from '../notice-room/room.ts'
import { atom } from 'nanostores'
import { type Clock, pageClock } from './clock.ts'

/** A button on a pop-up: its word and what it does. */
type PopupAction = { label: string; does(): void }
/** A short message over the game. Its words are message names, so a language change shows at once. */
export type Popup = Message & {
  busy?: boolean
  id: number
  inputs?: Record<string, unknown>
  action?: PopupAction
}
/** How long a pop-up with no button stays. */
const stays = 5000
/** More than this many at once and the oldest leaves. */
const most = 3

export function createNotices(clock: Clock = pageClock) {
  const popups = atom<Popup[]>([])
  // Each pop-up with no button: the way to call off its leaving, or null while held.
  const timers = new Map<number, (() => void) | null>()
  const log = atom<Message[]>([])
  const playerPosition = atom<{ x: number; y: number } | undefined>()
  const times = new Map<number, { left: number; since: number; mode: string; cancel: () => void }>()
  const now = () => clock.now?.() ?? 0
  function timing(id: number, mode: 'show' | 'blocked' | 'behind', reset = false) {
    const old = times.get(id)
    if (old?.mode === mode && !reset) return
    old?.cancel()
    const since = now()
    const left = reset || !old ? stays : old.left - (old.mode === 'show' ? since - old.since : 0)
    const cancel = mode === 'blocked' ? () => {} : clock.wait(mode === 'behind' ? stays : left, () => remove(id))
    times.set(id, { left, since, mode, cancel })
  }
  let held = false
  const leaveLater = (id: number): void =>
    void timers.set(
      id,
      clock.wait(stays, () => remove(id)),
    )
  let next = 1

  const remove = (id: number): void => {
    timers.get(id)?.()
    timers.delete(id)
    times.get(id)?.cancel()
    times.delete(id)
    popups.set(popups.get().filter((p) => p.id !== id))
  }

  return {
    popups,
    log,
    playerPosition,
    ring: atom<RingRoom | undefined>(),
    timing,
    network: atom<Popup | undefined>(),

    /** Shows a pop-up. One with a button stays until it is pressed or closed; one without leaves after 5 seconds. */
    say(message: string | Message, action?: PopupAction, inputs?: Record<string, unknown>, player?: number): void {
      const item =
        typeof message === 'string' ? { word: message, ...(player === undefined ? {} : { player }) } : message
      if (item.count !== undefined) log.set([...log.get().slice(-99), item])
      const before = popups
        .get()
        .find(
          (p) =>
            p.word === item.word &&
            p.player === item.player &&
            p.icon === item.icon &&
            (p.count === undefined) === (item.count === undefined),
        )
      if (before) {
        if (item.count === undefined) return
        const list = popups.get()
        popups.set(list.with(list.indexOf(before), { ...before, count: (before.count ?? 0) + item.count }))
        timing(before.id, 'show', true)
        return
      }
      const id = next++
      const all = [
        ...popups.get(),
        {
          id,
          ...item,
          ...(inputs ? { inputs } : {}),
          ...(action ? { action } : {}),
        },
      ]
      for (const old of all.slice(0, Math.max(0, all.length - most))) remove(old.id)
      popups.set(all.slice(-most))
      if (item.count !== undefined) timing(id, 'show')
      else if (!action) timers.set(id, held ? null : clock.wait(stays, () => remove(id)))
    },
    /**
     * Holds the pop-ups with no button while they wait to be seen (no room for them in play), and lets them go: each
     * then stays its whole 5 seconds from that moment.
     */
    hold(on: boolean): void {
      if (on === held) return
      held = on
      for (const id of timers.keys()) {
        timers.get(id)?.()
        if (on) timers.set(id, null)
        else leaveLater(id)
      }
    },
    /** Presses a pop-up's button: it does its job once and the pop-up goes. */
    press(id: number): void {
      const found = popups.get().find((p) => p.id === id)
      if (!found) return
      remove(id)
      found.action?.does()
    },
    close: remove,
  }
}
