import { distance2D, serialize, ticksFromSeconds } from '@automataframework/core'
import type { Incident } from '../observe.ts'
import type { PlaytestHazard } from '../probe.ts'
import type { Finding } from '../report.ts'
import { forkAt, type Lab, type Timeline } from '../timeline.ts'

export type Proof = 'proven' | 'violated' | 'unproven'
export type Explain = (id: string, level: Finding['level'], fix: string, evidence?: Finding['evidence']) => void
export type Telegraph = { proof: Proof; ticks: number; by: 'sight' | 'cue' | 'none' }
export const windowTicks = ticksFromSeconds(2)

export function telegraph<GameState>(lab: Lab<GameState>, timeline: Timeline, incident: Incident, explain: Explain) {
  const { tick, place, player } = incident
  const { probe } = lab
  const {
    frames,
    round: { first },
  } = timeline
  const start = Math.max(first, tick - windowTicks)
  const fork = forkAt(lab, timeline, start)
  const seen = new Map<string, number>()
  let hazard: PlaytestHazard | undefined
  for (let time = start; time <= tick; time++) {
    if (time > start) fork.step(frames[time - first - 1]!.inputs)
    const snapshot = serialize(fork.state)
    const view = probe.view2D?.(snapshot, player)
    for (const danger of probe.hazards?.(snapshot) ?? []) {
      const { x, y } = danger.position2D
      if (
        time === tick &&
        place &&
        (!hazard || distance2D(place.position2D, danger.position2D) < distance2D(place.position2D, hazard.position2D))
      )
        hazard = danger
      if (danger.visible === false || seen.has(danger.id)) continue
      if (view && (x < view.left || x > view.right || y < view.top || y > view.bottom)) continue
      seen.set(danger.id, time)
    }
  }
  const beats = frames.slice(Math.max(0, start - windowTicks - first - 1), tick - first).flatMap((frame) => frame.beats)
  const target = hazard?.position2D ?? beats.find((beat) => beat.tick === tick && beat.position2D)?.position2D
  const sight = hazard && seen.get(hazard.id)
  const cue = beats.find((beat) => {
    if (beat.tick < start || beat.tick >= tick) return false
    if (beat.position2D) return target && distance2D(beat.position2D, target) <= 2 * (hazard?.radius ?? 0) + 1
    if (beat.position3D) return false
    // A sound made by the player's own button is feedback, not advance warning.
    if (beat.channel === 'sound' && beat.id && frames[beat.tick - first - 1]?.inputs[player]?.down.includes(beat.id))
      return false
    return !beats.some(
      (other) =>
        other.tick < beat.tick &&
        other.tick >= beat.tick - windowTicks &&
        other.channel === beat.channel &&
        other.id === beat.id,
    )
  })?.tick
  const earliest = Math.min(sight ?? Infinity, cue ?? Infinity)
  const by = earliest === Infinity ? 'none' : earliest === sight ? 'sight' : 'cue'
  const ticks = by === 'none' ? 0 : tick - earliest
  let proof: Proof = 'proven'
  if (!target && !beats.some((beat) => beat.tick >= start)) {
    proof = 'unproven'
    explain('telegraph-unproven', 'note', 'Expose the threat and player location in the playtest probe.')
  } else if (ticks < 18) {
    proof = 'violated'
    const tight = ticks >= 15
    explain(
      tight ? 'tight-telegraph' : 'no-telegraph',
      tight ? 'warn' : 'fail',
      'Show or signal the threat at least 18 ticks before impact.',
      { ticks, by },
    )
  }
  const warning: Telegraph = { proof, ticks, by }
  return { warning, hazard }
}
