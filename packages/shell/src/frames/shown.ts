import {
  simulationOf,
  takeFeedback,
  takeSounds,
  type SimulationHost,
  type Feedback,
  ticksPerSecond,
} from '@automataframework/core'
import type { HudWindow } from './hud/show.ts'
import { atom } from 'nanostores'

type HudHolder = { keep(): HudWindow[]; restore(lines: HudWindow[]): void; refresh(): void }

export function createShownFrame(parts: {
  own: SimulationHost
  tick(): number
  gameTick?(): number
  refreshHud(): void
  emit(lines: Feedback[]): void
  captions(): void
  mute(on: boolean): void
}) {
  const drawnTick = atom(0)
  const waits = new Map<() => void, number>()
  const holders = new Set<() => Feedback[]>()
  let hud: HudHolder | undefined
  let windows: HudWindow[] = []
  let kept: Feedback[] = []
  let first: number | undefined
  const clock = {
    filming: () => first !== undefined,
    now: () => (first === undefined ? performance.now() : ((parts.tick() - first) * 1000) / ticksPerSecond),
    wait(ms: number, fire: () => void) {
      if (first === undefined) {
        const timer = setTimeout(fire, ms)
        return () => clearTimeout(timer)
      }
      waits.set(fire, parts.tick() + Math.round((ms * ticksPerSecond) / 1000))
      return () => {
        waits.delete(fire)
      }
    },
  }
  function refreshHud() {
    drawnTick.set(parts.gameTick?.() ?? parts.tick())
    hud?.refresh()
  }
  function draw() {
    parts.refreshHud()
    refreshHud()
  }
  return {
    clock,
    drawnTick,
    refreshHud,
    holds(read: (() => Feedback[]) | HudHolder) {
      if (typeof read !== 'function') {
        hud = read
        return () => {
          hud = undefined
        }
      }
      holders.add(read)
      return () => {
        holders.delete(read)
      }
    },
    keep(start: number) {
      kept = [...holders].flatMap((read) => read())
      windows = hud?.keep() ?? []
      first = start
      parts.mute(true)
    },
    reset() {
      waits.clear()
      draw()
    },
    restore() {
      first = undefined
      waits.clear()
      parts.mute(false)
      draw()
      hud?.restore(windows)
      windows = []
      parts.emit(kept)
      kept = []
    },
    film() {
      const simulation = simulationOf(parts.own)
      takeSounds(simulation)
      parts.emit(takeFeedback(simulation))
      for (const [fire, due] of waits)
        if (parts.tick() >= due) {
          waits.delete(fire)
          fire()
        }
      draw()
      // Cues take their start time from the tick just drawn.
      parts.captions()
    },
  }
}
export type ShownFrame = ReturnType<typeof createShownFrame>
