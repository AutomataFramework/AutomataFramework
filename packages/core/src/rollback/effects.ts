import { type Ask, takeSounds } from '../requests/position.ts'
import { type Cue, takeCues } from '../requests/cues.ts'
import { type Feedback, takeFeedback } from '../requests/player-feedback.ts'
import { takeBuzzes } from '../requests/buzz.ts'
import { type Popup, takePopupDetails } from '../requests/popups.ts'
import { context } from '../world/context.ts'

export type RollbackEffects = {
  tick: number
  sounds: Ask[]
  buzzes: number[]
  popups: Popup[]
  cues: Cue[]
  feedback: Feedback[]
}

/** Remember even requests that disappear on one correction and come back on the next. */
export function collectEffects(tick: number, seen: Set<string>, emit?: (effects: RollbackEffects) => void): void {
  const own = context()
  own.checkpoint = false
  own.slowMotion = 1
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
  const sounds = fresh('sound', takeSounds())
  const buzzes = fresh('buzz', takeBuzzes())
  const popups = fresh('popup', takePopupDetails())
  const cues = fresh('cue', takeCues())
  const feedback = fresh('feedback', takeFeedback())
  if (feedback.length || sounds.length || buzzes.length || popups.length || cues.length)
    emit?.({ tick, sounds, buzzes, popups, cues, feedback })
}
