import {
  action,
  type ActionCall,
  type Simulation,
  hudEvent,
  type RuleManager,
  type RuleMemory,
  flagOf,
  setFlag,
} from '@automataframework/core'
import type { z } from 'zod'
import { actions } from './actions.ts'
import type { Goal, GoalsFile } from './schema.ts'

/** Describes progress towards a goal. */
export type GoalStatus = 'locked' | 'open' | 'done' | 'closed'

const done = (memory: RuleMemory, id: string) => flagOf(memory, `goal.${id}.done`)

function status(file: GoalsFile, memory: RuleMemory, goal: Goal): GoalStatus {
  if (done(memory, goal.id)) return 'done'
  if (flagOf(memory, `goal.${goal.id}.closed`)) return 'closed'
  if (flagOf(memory, `goal.${goal.id}.open`)) return 'open'
  const required = (id: string) => !goal.final || !file.goals.some((one) => one.id === id && one.optional)
  if (goal.needs?.some((id) => required(id) && !done(memory, id))) return 'locked'
  if (goal.needsAny?.some(required) && !goal.needsAny.some((id) => done(memory, id))) return 'locked'
  return 'open'
}

/**
 * Looks up a goal's current status.
 * @param file - Goal definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Goal to inspect.
 */
export function goalStatus(file: GoalsFile, memory: RuleMemory, id: string): GoalStatus {
  const goal = file.goals.find((one) => one.id === id)
  return goal ? status(file, memory, goal) : 'locked'
}

/**
 * Lists goals that are currently open.
 * @param file - Goal definitions.
 * @param memory - Rule memory for the current run.
 */
export function openGoals(file: GoalsFile, memory: RuleMemory): Goal[] {
  return file.goals.filter((goal) => status(file, memory, goal) === 'open')
}

/**
 * Records completion of a goal.
 * @param simulation - Simulation that owns the state.
 * @param file - Goal definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Goal to complete.
 */
export function completeGoal(simulation: Simulation, file: GoalsFile, memory: RuleMemory, id: string): boolean {
  const goal = file.goals.find((one) => one.id === id)
  if (!goal || status(file, memory, goal) !== 'open') return false
  const first = () => file.goals.find((one) => !one.optional && status(file, memory, one) === 'open')
  const before = first()
  setFlag(memory, `goal.${id}.done`, true)
  for (const other of goal.closes ?? []) setFlag(memory, `goal.${other}.closed`, true)
  if (before !== first()) hudEvent(simulation, 'goal.changed')
  return true
}

/**
 * Checks whether any final goal is complete.
 * @param file - Goal definitions.
 * @param memory - Rule memory for the current run.
 */
export function finalDone(file: GoalsFile, memory: RuleMemory): boolean {
  return file.goals.some((goal) => goal.final && done(memory, goal.id))
}

/**
 * Registers goal progress actions.
 * @param manager - Rule manager receiving the actions.
 * @param file - Goal definitions.
 */
export function registerGoalActions<Subject>(manager: RuleManager<Subject>, file: GoalsFile): void {
  function objective(simulation: Simulation, params: z.infer<typeof actions.objective>, { rule }: ActionCall) {
    if (!rule) throw Error('Run objective from a rule or sequence.')
    const { memory } = rule
    const { goal } = params
    if (!file.goals.some((row) => row.id === goal)) throw Error('Unknown goal "' + goal + '".')
    setFlag(memory, 'goal.' + goal + '.open', params.status === 'open')
    setFlag(memory, 'goal.' + goal + '.done', params.status === 'done')
    setFlag(memory, 'goal.' + goal + '.closed', params.status === 'closed')
    hudEvent(simulation, 'goal.changed')
  }
  manager.registerGameAction(
    action({
      name: 'objective',
      label: 'Set objective',
      params: actions.objective,
      run(simulation, params, call) {
        objective(simulation, params, call)
        return 'done'
      },
      finish: objective,
    }),
  )
  manager.registerAction(
    'goals.complete',
    ({ simulation, memory }, params) => completeGoal(simulation, file, memory, params['id'] as string),
    actions['goals.complete'],
  )
}
