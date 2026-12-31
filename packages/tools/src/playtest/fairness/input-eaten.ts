import { distance2D, hashState } from '@automataframework/core'
import type { Incident } from '../observe.ts'
import type { PlaytestHazard } from '../probe.ts'
import { forkAt, type Lab, type Timeline } from '../timeline.ts'
import { type Explain, type Proof, windowTicks } from './telegraph.ts'

export type InputProof = {
  proof: Proof
  action?: string
  pressedTicksBefore?: number
  neededTicksEarlier?: number
  cause?: 'eaten' | 'no-buffer' | 'hitbox'
}

export function inputEaten<GameState>(
  lab: Lab<GameState>,
  timeline: Timeline,
  incident: Incident,
  buttons: string[],
  hazard: PlaytestHazard | undefined,
  explain: Explain,
): InputProof {
  const { tick, place, player } = incident
  const {
    frames,
    round: { first },
  } = timeline
  const inputsAt = (time: number) => frames[time - first - 1]?.inputs ?? []
  const held = (time: number, action: string) => inputsAt(time)[player]?.down.includes(action)
  for (let time = tick - 1; time >= Math.max(first + 1, tick - 9); time--) {
    for (const action of buttons) {
      if (!held(time, action) || held(time - 1, action)) continue
      const edge = { action, pressedTicksBefore: tick - time }
      let release = time + 1
      while (held(release, action)) release++
      const replay = (earlier: number) => {
        const start = Math.max(first, tick - windowTicks)
        const fork = forkAt(lab, timeline, start)
        const end = earlier ? tick + 30 : tick - 1
        for (let next = start + 1; next <= end && !fork.state.outcome; next++) {
          const inputs = structuredClone(inputsAt(next))
          if (next >= time - earlier && next < release) {
            const input = (inputs[player] ??= { down: [], sticks: {} })
            input.down = input.down.filter((id) => id !== action)
            if (earlier && next < release - earlier) input.down.push(action)
          }
          fork.step(inputs)
          if (earlier && next >= time - earlier && fork.incidents.length) return false
        }
        return earlier ? true : hashState(fork.state) === timeline.hashes[tick - first - 1]
      }
      if (replay(0)) {
        explain('input-eaten', 'fail', 'Accept the evasive press or signal when it is unavailable.', edge)
        return { proof: 'violated', cause: 'eaten', ...edge }
      }
      for (let earlier = 1; earlier <= 6 && time - earlier > first; earlier++) {
        if (!replay(earlier)) continue
        const evidence = { ...edge, neededTicksEarlier: earlier }
        explain(
          'missing-input-buffer',
          earlier <= 3 ? 'fail' : 'warn',
          'Buffer the press through the start of the move.',
          evidence,
        )
        return { proof: 'violated', cause: 'no-buffer', ...evidence }
      }
      if (place && hazard && distance2D(place.position2D, hazard.position2D) > 1.1 * hazard.radius) {
        explain('hitbox-lie', 'fail', 'Match the collision radius to the visible hazard.', edge)
        return { proof: 'violated', cause: 'hitbox', ...edge }
      }
    }
  }
  return { proof: 'proven' }
}
