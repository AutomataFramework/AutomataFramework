import {
  type Change,
  type Context,
  type State,
  type SystemTimes,
  entityCounts,
  firedRules,
  hashState,
  provide,
} from '@automataframework/core'
import { frameStats } from '@automataframework/2d'
import type { Session } from '../play/session.ts'
import { openDebug } from './debug.ts'

/**
 * What the page does to feed and steer the `?debug` window, in one place. Called before the game's loop runs, it puts
 * Hold still over the session's loop (Decorator over the loop's hooks): the loop also waits while `waiting()` says so
 * (before "Click to try" is pressed, the game stays on its first frame). `open` shows the window with its reads; its
 * Speed line sets `session.debugSpeed`.
 */
export function wireDebug(parts: { own: Context; session: Session; waiting(): boolean }) {
  const { own, session } = parts
  let held = false
  let oneTick = false
  const start = session.start
  session.start = (hooks) =>
    start({
      ...hooks,
      playing: () => {
        if (parts.waiting() || !hooks.playing()) return false
        if (!held) return true
        const go = oneTick
        oneTick = false
        return go
      },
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
          const stats = provide(own, frameStats)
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
          freeze: (on) => void (held = on),
          stepOnce: () => void (oneTick = true),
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
