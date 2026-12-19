import { type Vector2D, distanceSquared2D } from '../maths/vector-2d.ts'
import type { RuleManager } from '../rules/manager.ts'
import { type RuleMemory, setFlag, setQuality } from '../rules/memory.ts'
import type { RuleCondition } from '../rules/schema.ts'
import { stateMachine } from '../state-machine/state-machine.ts'
import type { Ticking } from '../timers/timers.ts'
import { trait } from '../world/traits.ts'
import type { BrainFile } from './schema.ts'
import { type BrainAction, type BrainState, restart, runTree } from './tree.ts'

export const mind = trait('mind', { brain: '' })

export function withinSteps(from: Vector2D, to: Vector2D, steps: number, stepSize: number): boolean {
  const reach = steps * stepSize
  return steps >= 0 && stepSize >= 0 && distanceSquared2D(from, to) <= reach * reach
}

export function hourOf(state: Ticking, dayTicks: number): number {
  if (!Number.isSafeInteger(dayTicks) || dayTicks < 1) throw new RangeError('Use a whole day of at least one tick.')
  const today = state.tick - Math.floor(state.tick / dayTicks) * dayTicks
  return Math.floor((today * 24) / dayTicks)
}

function planFor(file: BrainFile) {
  const machine = stateMachine<BrainState>(Object.fromEntries(file.wants.map(({ id }) => [id, {}])))
  const schedule = file.schedule.toSorted((first, second) => second.from - first.from)
  const wants = new Map(file.wants.map((want) => [want.id, want]))

  function choose(own: BrainState, hour: number, passes: (conditions: RuleCondition[]) => boolean) {
    const { stack } = own
    const scheduled = (schedule.find((entry) => entry.from <= hour) ?? schedule[0])?.want
    if (!scheduled) throw new Error('Schedule at least one want.')
    const running = machine.top(stack)
    if (stack[0] !== scheduled || stack.some((name) => !wants.has(name))) {
      stack.length = 0
      machine.push(stack, scheduled, own)
    }

    let best = scheduled
    let highest = -Infinity
    let current = -Infinity
    for (const want of file.wants) {
      let score = want.score
      if (want.id === scheduled) score += file.scheduleScore ?? 50
      for (const bonus of want.adds ?? []) if (passes(bonus.when)) score += bonus.add
      if (score > highest) {
        highest = score
        best = want.id
      }
      if (want.id === running) current = score
    }
    const winner = running && highest <= current + (file.margin ?? 10) ? running : best
    if (winner !== running) restart(own)
    if (!machine.popTo(stack, winner, own)) machine.push(stack, winner, own)
    const chosen = wants.get(winner)
    if (!chosen) throw new Error(`There is no want "${winner}".`)
    return chosen.tree
  }
  return { choose, machine }
}

export type BrainRunner<Subject> = ReturnType<typeof createBrainRunner<Subject>>

export function createBrainRunner<Subject>(rules: RuleManager<Subject>) {
  const plans = new WeakMap<BrainFile, ReturnType<typeof planFor>>()
  const actions = new Map<string, BrainAction<Subject>>()
  return {
    registerAction(name: string, run: BrainAction<Subject>): void {
      actions.set(name, run)
    },
    update(
      state: Ticking,
      own: BrainState,
      file: BrainFile,
      memory: RuleMemory,
      subject: Subject,
      near: boolean,
    ): void {
      const hour = hourOf(state, file.dayTicks)
      setFlag(memory, `brain.${file.id}.near`, near)
      setQuality(memory, `brain.${file.id}.hour`, hour)
      const plan = plans.get(file) ?? planFor(file)
      plans.set(file, plan)
      const passes = (conditions: RuleCondition[]) => rules.test(memory, conditions, { tick: state.tick, subject })
      const tree = plan.choose(own, hour, passes)
      if (runTree(own, tree, state.tick, subject, actions, passes) !== 'running') {
        plan.machine.pop(own.stack, own)
        restart(own)
      }
    },
  }
}
