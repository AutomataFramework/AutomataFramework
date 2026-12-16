import { type Ask, clamp, secondsFromTicks } from '@automataframework/core'
import { atom } from 'nanostores'
import type { ReplayCommand } from './commands.ts'

/** A replay's speeds, slowest first. */
export const speeds = ['slow', 'normal', 'fast'] as const
export type ReplaySpeed = (typeof speeds)[number]
export type ReplayMode = 'playing' | 'paused' | 'ended'

/** Ticks as whole seconds, and as the bar's clock reads them (`1:05`). */
export const seconds = (ticks: number): number => Math.round(secondsFromTicks(ticks))
export const clock = (ticks: number): string =>
  `${Math.floor(seconds(ticks) / 60)}:${String(seconds(ticks) % 60).padStart(2, '0')}`

/** How far a jump goes: 5 seconds of game time. */
const jumpTicks = 300

/**
 * What the viewer needs from the game it shows (a port the session fills): the round's first and last tick and its
 * marks; the game put at a tick, or stepped one tick on; what the steps asked for since the last `drain` (sounds and
 * cues kept when `keep`, else dropped; buzzes, pop-ups and checkpoints always dropped), handing the sounds back; and
 * the game put back at the round's end.
 */
export type ReplayPort = {
  first: number
  last: number
  marks: number[]
  seek(tick: number): void
  step(): void
  drain(keep: boolean): Ask[]
  close(): void
}

/**
 * Watches a kept round (State: playing, paused, ended). Its clock is the game's loop, which calls `step` once per tick
 * of game time at the replay's speed; the bar reads its stores and calls `command`. `closed` is told when it closes.
 */
export function createViewer(closed: () => void) {
  const mode = atom<ReplayMode>('paused')
  const at = atom({ first: 0, now: 0, last: 0 })
  const speed = atom<ReplaySpeed>('normal')
  const marks = atom<number[]>([])
  let port: ReplayPort | undefined

  /** Moves to `tick`, held inside the round, and stays playing or paused; past the end is the end. */
  function goTo(tick: number): void {
    if (!port) return
    const now = clamp(Math.round(tick), port.first, port.last)
    port.seek(now)
    // A jump is not play: nothing it asked for is heard.
    port.drain(false)
    at.set({ ...at.get(), now })
    if (now >= port.last) mode.set('ended')
    else if (mode.get() === 'ended') mode.set('paused')
  }

  const shift = (by: 1 | -1): void => {
    const next = speeds[clamp(speeds.indexOf(speed.get()) + by, 0, speeds.length - 1)]
    if (next) speed.set(next)
  }

  const commands: Record<ReplayCommand, (tick?: number) => void> = {
    'play-or-pause': () => {
      if (mode.get() === 'ended') {
        goTo(port?.first ?? 0)
        mode.set('playing')
      } else mode.set(mode.get() === 'playing' ? 'paused' : 'playing')
    },
    'jump-back': () => goTo(at.get().now - jumpTicks),
    'jump-forward': () => goTo(at.get().now + jumpTicks),
    slower: () => shift(-1),
    faster: () => shift(1),
    close: () => {
      port?.close()
      port = undefined
      closed()
    },
    'go-to': (tick = at.get().now) => goTo(tick),
  }

  return {
    mode,
    at,
    speed,
    marks,
    /** Shows `round` from its start, playing at Normal. */
    open(round: ReplayPort): void {
      port = round
      speed.set('normal')
      marks.set(round.marks)
      at.set({ first: round.first, now: round.first, last: round.last })
      mode.set('playing')
      goTo(round.first)
    },
    /** One tick of the replay while it plays: sounds and cues are heard only at Normal. */
    step(): void {
      if (!port || mode.get() !== 'playing') return
      port.step()
      port.drain(speed.get() === 'normal')
      const now = at.get().now + 1
      at.set({ ...at.get(), now })
      if (now >= port.last) mode.set('ended')
    },
    command(name: ReplayCommand, tick?: number): void {
      commands[name](tick)
    },
  }
}

export type Viewer = ReturnType<typeof createViewer>
