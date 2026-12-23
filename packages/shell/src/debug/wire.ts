import {
  type Change,
  type SimulationHost,
  type Stage,
  type State,
  type SystemTimes,
  entityCounts,
  firedRules,
  hashState,
} from '@automataframework/core'
import type { Session } from '../play/session.ts'
import type { PauseHolders } from '../events/holders.ts'
import { openDebug } from './debug.ts'

export function debugGate(holders: PauseHolders, waiting: () => boolean, online: () => boolean) {
  let oneTick = false
  return {
    freeze(on: boolean) {
      oneTick = false
      holders.set('debug', on)
    },
    stepOnce() {
      oneTick = !waiting() && holders.free('debug') && holders.held.get().includes('debug')
    },
    playing(ready: () => boolean, consume = true) {
      const go = oneTick
      if (consume) oneTick = false
      if (waiting() || !ready()) return false
      return online() || !holders.held.get().includes('debug') || go
    },
  }
}

/**
 * What the page does to feed and steer the `?debug` window, in one place. Called before the game's loop runs, it puts
 * Hold still over the session's loop (Decorator over the loop's hooks): the loop also waits while `waiting()` says so
 * (before "Click to try" is pressed, the game stays on its first frame). `open` shows the window with its reads; its
 * Speed line sets `session.debugSpeed`.
 */
export function wireDebug(parts: {
  stage: Pick<Stage, 'stats'>
  own: SimulationHost
  session: Session
  holders: PauseHolders
  waiting(): boolean
}) {
  const { own, session, holders } = parts
  const gate = debugGate(holders, parts.waiting, () => !!session.online?.play.state)
  const start = session.start
  session.start = (hooks) =>
    start({
      ...hooks,
      playing: (consume) => gate.playing(hooks.playing, consume),
    })
  return {
    open: (reads: {
      box: HTMLElement
      screen(): string
      graphics(): string
      sounds(): number
      systemTimes: (() => SystemTimes) | undefined
      changes: (() => Change[]) | undefined
      send(event: string): void
      events: string[]
    }) =>
      openDebug({
        box: reads.box,
        read: () => {
          const stats = parts.stage.stats()
          return {
            split: session.online?.diagnostic,
            fps: stats.fps,
            lowest: stats.lowest,
            worstMs: stats.worstMs,
            tick: session.state().tick,
            hash: hashState(session.state() as State<unknown>),
            screen: reads.screen(),
            graphics: reads.graphics(),
            sounds: reads.sounds(),
            ...entityCounts(session.state().world),
            groups: [...(reads.systemTimes?.().groups ?? [])],
            sets: [...(reads.systemTimes?.().sets ?? [])],
            timers: [...(reads.systemTimes?.().named ?? [])],
            speed: session.debugSpeed.get(),
          }
        },
        actions: {
          freeze: gate.freeze,
          stepOnce: gate.stepOnce,
          send: reads.send,
          setSpeed: (speed) => session.debugSpeed.set(speed),
        },
        events: reads.events,
        rules: () => firedRules(own),
        changes: () => reads.changes?.() ?? [],
        // A library that cannot be fetched leaves the game as it is, with no window: it is only for the maker.
      }).catch((error: unknown) => {
        console.warn('The debug window could not load.', error)
        return null
      }),
  }
}
