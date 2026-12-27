import { gameTick } from '@automataframework/core'
import {
  type Vector2D,
  distanceSquared2D,
  type RuleManager,
  type RuleMemory,
  setFlag,
  setQuality,
  type WrittenCondition,
  stateMachine,
  type Ticking,
  type Simulation,
  trait,
} from '@automataframework/core'
import type { ScheduleFile } from './schedule.ts'
import type { BrainFile } from './schema.ts'
import { type BrainAction, type BrainState, restart, runTree } from './tree.ts'

/**
 * Attaches decision state to an actor.
 * @param params - Initial field overrides for this trait.
 */
export const mind = trait('mind', { brain: '' })

/**
 * Tests whether a destination lies within a step budget.
 * @param from - Starting position.
 * @param to - Destination.
 * @param steps - Maximum step count.
 * @param stepSize - Distance per step.
 */
export function withinSteps(from: Vector2D, to: Vector2D, steps: number, stepSize: number): boolean {
  const reach = steps * stepSize
  return steps >= 0 && stepSize >= 0 && distanceSquared2D(from, to) <= reach * reach
}

/**
 * Computes the in-game hour from the game clock.
 * @param state - Simulation clock.
 * @param dayTicks - Length of one day in ticks.
 */
export function hourOf(state: Ticking, dayTicks: number): number {
  if (!Number.isSafeInteger(dayTicks) || dayTicks < 1) throw new RangeError('Use a whole day of at least one tick.')
  const today = gameTick(state) - Math.floor(gameTick(state) / dayTicks) * dayTicks
  return Math.floor((today * 24) / dayTicks)
}

function planFor(file: BrainFile, schedules: readonly ScheduleFile[]) {
  const machine = stateMachine<BrainState>(Object.fromEntries(file.wants.map(({ id }) => [id, {}])))
  const shared = typeof file.schedule === 'string' ? schedules.find((row) => row.id === file.schedule) : undefined
  if (typeof file.schedule === 'string' && !shared) throw Error('Unknown schedule "' + file.schedule + '".')
  const schedule =
    typeof file.schedule === 'string' ? [] : file.schedule.toSorted((first, second) => second.from - first.from)
  const wants = new Map(file.wants.map((want) => [want.id, want]))

  function choose(own: BrainState, hour: number, passes: (conditions: WrittenCondition[]) => boolean) {
    const { stack } = own
    const scheduled = shared
      ? shared.rows.find((row) => row.fromHour <= hour && (!row.when || passes(row.when)))?.want
      : (schedule.find((entry) => entry.from <= hour) ?? schedule[0])?.want
    if (!scheduled && !shared) throw new Error('Schedule at least one want.')
    const running = machine.top(stack)
    if (scheduled && (stack[0] !== scheduled || stack.some((name) => !wants.has(name)))) {
      stack.length = 0
      machine.push(stack, scheduled, own)
    }

    let best = scheduled ?? file.wants[0]!.id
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

/** Runs a subject's behaviour and schedule. */
export type BrainRunner<Subject> = ReturnType<typeof createBrainRunner<Subject>>

/**
 * Creates a behaviour runner with rules and daily schedules.
 * @param rules - Rule evaluation services.
 * @param schedules - Available schedules.
 * @param dayTicks - Length of one day in ticks.
 */
export function createBrainRunner<Subject>(
  rules: RuleManager<Subject>,
  schedules: readonly ScheduleFile[] = [],
  dayTicks?: number,
) {
  const plans = new WeakMap<BrainFile, ReturnType<typeof planFor>>()
  const actions = new Map<string, BrainAction<Subject>>()
  return {
    registerAction(name: string, run: BrainAction<Subject>): void {
      actions.set(name, run)
    },
    update(
      state: Ticking | Simulation,
      own: BrainState,
      file: BrainFile,
      memory: RuleMemory,
      subject: Subject,
      near: boolean,
    ): void {
      const tick = gameTick(state)
      const hour = hourOf({ tick }, dayTicks ?? file.dayTicks)
      setFlag(memory, `brain.${file.id}.near`, near)
      setQuality(memory, `brain.${file.id}.hour`, hour)
      const plan = plans.get(file) ?? planFor(file, schedules)
      plans.set(file, plan)
      const passes = (conditions: WrittenCondition[]) =>
        rules.test(memory, conditions, { tick, subject, ...('plan' in state && { view: state }) })
      const tree = plan.choose(own, hour, passes)
      if (runTree(own, tree, tick, subject, actions, passes) !== 'running') {
        plan.machine.pop(own.stack, own)
        restart(own)
      }
    },
  }
}
