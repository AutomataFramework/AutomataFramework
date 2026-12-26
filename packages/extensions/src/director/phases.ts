import { action, stateMachine, type Simulation, type RuleAction, type Condition } from '@automataframework/core'
import { phaseParams, type DirectorFile } from '../director-content/schema.ts'

export type StoryTurn = {
  test(list: readonly Condition[]): boolean
  run(list: readonly RuleAction[]): void
}
export type PhaseState = { stack: string[]; request?: string; seen?: string[] }

export function phasePlan({ phases }: DirectorFile, read: (simulation: Simulation) => PhaseState) {
  const rows = new Map(phases.map((row) => [row.id, row]))
  const machine = stateMachine<void>(Object.fromEntries(phases.map(({ id, parent }) => [id, parent ? { parent } : {}])))
  function request(simulation: Simulation, { phase }: { phase: string }) {
    if (!rows.has(phase)) throw Error('Unknown phase "' + phase + '".')
    read(simulation).request = phase
  }
  const ask = action({
    name: 'phase',
    label: 'Request phase',
    params: phaseParams,
    run(simulation, params) {
      request(simulation, params)
      return 'done'
    },
    finish: request,
  })
  function ancestors(id: string) {
    const chain = []
    for (let row = rows.get(id); row; row = row.parent ? rows.get(row.parent) : undefined) chain.push(row)
    return chain
  }
  function update(state: PhaseState, turn: StoryTurn) {
    const { stack, seen } = state
    const previous = machine.top(stack)!
    const holding = phases
      .filter((row, index) => (seen || index > 0) && row.when && turn.test(row.when))
      .map((row) => row.id)
    state.seen = holding
    if (!seen) {
      for (const row of ancestors(previous).toReversed()) turn.run(row.enter ?? [])
      return
    }
    const next = state.request ?? holding.findLast((id) => !seen.includes(id))
    delete state.request
    if (!next || previous === next) return
    const entering = ancestors(next).filter((row) => !machine.isIn(stack, row.id))
    for (const row of ancestors(previous)) {
      if (machine.isIn([next], row.id)) break
      turn.run(row.leave ?? [])
    }
    machine.replace(stack, next, undefined)
    for (const row of entering.toReversed()) turn.run(row.enter ?? [])
  }
  function music(id: string) {
    return ancestors(id).find((row) => row.music)?.music
  }
  return { ask, update, music }
}
