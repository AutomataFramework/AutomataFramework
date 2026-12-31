import { openTestState, stateUsesDevelopment } from '../check-game-state/test-states.ts'
import { type Inputs, ticksPerSecond, hashState, newState, serialize, step } from '@automataframework/core'
import { z } from 'zod'
import { loadCode } from '../game-runner/load.ts'
import { readRuns, startInput } from '../game-runner/runs.ts'
import { ok } from '../lib/result.ts'
import type { Io } from '../lib/command-types.ts'

export const play = {
  summary: 'Play the game with no screen: give it inputs and a number of ticks, and see where it ends.',
  input: z.object({
    ticks: z.coerce.number().int().min(1).max(1_000_000).optional().describe('How many ticks to play. 60 is a second.'),
    inputs: z.string().optional().describe('The inputs as JSON runs of ticks, or a file in the game holding them.'),
    state: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]*$/)
      .optional()
      .describe('Open tests/states/<id>.json before playing additional ticks.'),
    ...startInput,
  }),
  async run(
    input: {
      state?: string | undefined
      ticks?: number | undefined
      inputs?: string | undefined
      seed: number
      players: number
    },
    io: Io,
  ) {
    const code = await loadCode(io.cwd, input.state && stateUsesDevelopment(io.cwd, input.state) ? io.say : undefined)
    if (!code.ok) return code
    using host = code.value.host
    const opened = input.state ? openTestState(io.cwd, input.state, code.value) : undefined
    if (opened && !opened.ok) return opened
    let state = opened?.value ?? newState(code.value.game, { players: input.players, seed: input.seed }, host)
    const players = state.places ?? state.players.length
    const runs = readRuns(io.cwd, input.inputs, players)
    if (!runs.ok) return runs
    const ticks =
      input.ticks ?? (runs.value.reduce((sum, [count]) => sum + count, 0) || (input.state ? 0 : ticksPerSecond))
    const idle: Inputs = Array.from({ length: players }, () => ({ down: [], sticks: {} }))
    const each = runs.value.flatMap(([count, inputs]) => Array.from({ length: count }, () => inputs))
    for (let tick = 0; tick < ticks && state.outcome === null; tick += 1)
      state = step(code.value.game, state, each[tick] ?? idle)
    const ended =
      state.outcome === null
        ? `It is still going at tick ${state.tick}.`
        : `It ended in a ${state.outcome} at tick ${state.tick}.`
    io.say(ended)
    io.say(JSON.stringify(state.game))
    return ok({ tick: state.tick, outcome: state.outcome, hash: hashState(state), state: serialize(state) })
  },
}
