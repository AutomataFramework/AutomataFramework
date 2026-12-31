import { type PlayerInput, serialize } from '@automataframework/core'
import { movements, type ActionSet } from '../personas/actions.ts'
import { forkAt, type Lab, type Timeline } from '../timeline.ts'
import { type Explain, type Proof, windowTicks } from './telegraph.ts'

export type Escape = { proof: Proof; lastEscapeTick: number | null; tried: number; survived: number; clean: boolean }

function sequences(actions: ActionSet) {
  const moves = movements(actions.sticks[0])
  const choices: { move: PlayerInput; action?: string; offset?: number }[] = moves.map((move) => ({ move }))
  for (const action of actions.buttons)
    for (const offset of [0, 6, 12, 18])
      for (const move of moves) {
        if (choices.length === 64) return choices
        choices.push({ move, action, offset })
      }
  return choices
}

function cleanStart<GameState>(lab: Lab<GameState>, timeline: Timeline, tick: number) {
  const {
    frames,
    round: { first },
  } = timeline
  const start = Math.max(first, tick - 2 * windowTicks)
  const end = Math.max(first, tick - windowTicks)
  if (timeline.incidents.some((item) => item.tick >= start && item.tick <= end)) return false
  let vitality =
    frames[start - first - 2]?.vitality ?? lab.probe.vitality?.(serialize(forkAt(lab, timeline, first).state), 0) ?? 1
  for (const frame of frames.slice(Math.max(0, start - first - 1), end - first)) {
    if (frame.vitality < vitality) return false
    vitality = frame.vitality
  }
  return true
}

export function escape<GameState>(
  lab: Lab<GameState>,
  timeline: Timeline,
  tick: number,
  actions: ActionSet,
  warning: number,
  explain: Explain,
): Escape {
  const clean = cleanStart(lab, timeline, tick)
  const choices = sequences(actions)
  let tried = 0
  let survived = 0
  for (const lead of [24, 48, 72, windowTicks]) {
    const start = Math.max(timeline.round.first, tick - lead)
    for (const { move, action, offset } of choices) {
      tried++
      const fork = forkAt(lab, timeline, start)
      for (let time = start; time < tick + 30 && !fork.state.outcome; time++) {
        const press = action && time - start === offset
        const inputs = timeline.frames[time - timeline.round.first]?.inputs.slice() ?? []
        inputs[0] = press ? { ...move, down: [action] } : move
        fork.step(inputs)
        if (fork.incidents.length) break
      }
      if (!fork.incidents.length) survived++
    }
    if (survived) {
      const late = lead > 24 && warning < tick - start + 18
      if (lead > 24)
        explain(
          late ? 'late-warning' : 'committed-early',
          late ? 'fail' : 'note',
          late ? 'Signal the hazard before the last chance to dodge.' : 'Keep the early escape route visible.',
          { lastEscapeTick: start, warning },
        )
      return { proof: late ? 'violated' : 'proven', lastEscapeTick: start, tried, survived, clean }
    }
    if (start === timeline.round.first) break
  }
  if (clean) explain('unavoidable-trap', 'fail', 'Leave a safe route or an evasive move available.', { tried })
  return { proof: clean ? 'violated' : 'unproven', lastEscapeTick: null, tried, survived, clean }
}
