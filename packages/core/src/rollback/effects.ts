import { type Ask, takeSounds } from '../requests/position.ts'
import { type Cue, takeCues } from '../feedback-requests/cues.ts'
import { type Feedback, takeFeedback } from '../requests/player-feedback.ts'
import { takeBuzzes } from '../feedback-requests/buzz.ts'
import { type Popup, takePopupDetails } from '../feedback-requests/popups.ts'
import type { Simulation } from '../engine/types.ts'
import { takeCheckpoint, takeSlowMotion } from '../runtime/game.ts'

/** Groups presentation requests produced by a rollback tick. */
export type RollbackEffects = {
  tick: number
  sounds: Ask[]
  buzzes: number[]
  popups: Popup[]
  cues: Cue[]
  feedback: Feedback[]
}

/** Remember even requests that disappear on one correction and come back on the next. */
export function collectEffects(
  simulation: Simulation,
  tick: number,
  { seen, peaks }: { seen: Set<string>; peaks: Map<string, number> },
  emit?: (effects: RollbackEffects) => void,
): void {
  takeCheckpoint(simulation)
  takeSlowMotion(simulation)
  const fresh = <Item>(kind: string, items: Item[]): Item[] => {
    if (!items.length) return items
    const counts = new Map<string, number>()
    return items.filter((item) => {
      const key = kind + JSON.stringify(item)
      const count = (counts.get(key) ?? 0) + 1
      counts.set(key, count)
      const request = key + ':' + count
      if (seen.has(request)) return false
      seen.add(request)
      return true
    })
  }
  const sounds = fresh('sound', takeSounds(simulation))
  const buzzes = fresh('buzz', takeBuzzes(simulation, 'standalone'))
  const popups = fresh('popup', takePopupDetails(simulation))
  const cues = fresh('cue', takeCues(simulation))
  const feedback = fresh('feedback', takeFeedback(simulation)).filter((item) => {
    if (item.type === 'rumble' || !('strength' in item)) return true
    const previous = peaks.get(item.type) ?? 0
    if (item.strength <= previous) return false
    peaks.set(item.type, item.strength)
    item.strength -= previous
    return true
  })
  if (feedback.length || sounds.length || buzzes.length || popups.length || cues.length)
    emit?.({ tick, sounds, buzzes, popups, cues, feedback })
}
