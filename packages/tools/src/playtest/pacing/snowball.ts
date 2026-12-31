import { ticksFromSeconds } from '@automataframework/core'
import type { History } from '../personas/lookahead.ts'
import { play, type PlayOptions } from '../personas/play.ts'
import type { Lab } from '../timeline.ts'

export type Snowball = { seed: number; deficitTick: number; recovered: number; tried: number }

export function snowball<GameState>(lab: Lab<GameState>, options: PlayOptions, trunk: History, seed: number) {
  const deficit = trunk.frames.find((frame) => frame.vitality < 0.5)
  if (!deficit) return
  const deficitTick = deficit.tick
  const ticks = ticksFromSeconds(options.seconds) - (deficitTick - trunk.round.first)
  const result: Snowball = { seed, deficitTick, recovered: 0, tried: 3 }
  let ticksPlayed = 0
  for (let index = 1; index <= result.tried; index++) {
    const branch = { trunk, tick: deficitTick, ticks }
    const { frames } = play(lab, options, (seed + index) >>> 0, 'greedy', branch)
    if (frames.some((frame) => frame.vitality >= 0.5 || frame.outcome === 'win')) result.recovered++
    ticksPlayed += frames.length
  }
  return { result, ticksPlayed, duration: trunk.round.last - deficitTick }
}
