import { takeFeedback, takeSounds, type Context, type Feedback, ticksPerSecond } from '@automataframework/core'
import { takeCues } from '@automataframework/core/browser'
import { atom } from 'nanostores'

export function createShownFrame(parts: {
  own: Context
  tick(): number
  refreshHud(): void
  emit(lines: Feedback[]): void
  captions(cues: ReturnType<typeof takeCues>): void
  mute(on: boolean): void
}) {
  const drawnTick = atom(0)
  const waits = new Map<() => void, number>()
  const holders = new Set<() => Feedback[]>()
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
  const draw = () => {
    parts.refreshHud()
    drawnTick.set(parts.tick())
  }
  return {
    clock,
    drawnTick,
    holds(read: () => Feedback[]) {
      holders.add(read)
      return () => {
        holders.delete(read)
      }
    },
    keep(start: number) {
      kept = [...holders].flatMap((read) => read())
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
      parts.emit(kept)
      kept = []
    },
    film() {
      takeSounds(parts.own)
      parts.emit(takeFeedback(parts.own))
      parts.captions(takeCues(parts.own))
      for (const [fire, due] of waits)
        if (parts.tick() >= due) {
          waits.delete(fire)
          fire()
        }
      draw()
    },
  }
}
export type ShownFrame = ReturnType<typeof createShownFrame>
