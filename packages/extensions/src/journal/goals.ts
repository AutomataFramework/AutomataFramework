import { type Simulation, hudEvent, type RuleManager, type RuleMemory, flagOf, setFlag } from '@automataframework/core'
import { actions } from './actions.ts'
import type { Goal, GoalsFile } from './schema.ts'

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

export function goalStatus(file: GoalsFile, memory: RuleMemory, id: string): GoalStatus {
  const goal = file.goals.find((one) => one.id === id)
  return goal ? status(file, memory, goal) : 'locked'
}

export function openGoals(file: GoalsFile, memory: RuleMemory): Goal[] {
  return file.goals.filter((goal) => status(file, memory, goal) === 'open')
}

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

export function finalDone(file: GoalsFile, memory: RuleMemory): boolean {
  return file.goals.some((goal) => goal.final && done(memory, goal.id))
}

export function registerGoalActions<Subject>(manager: RuleManager<Subject>, file: GoalsFile): void {
  manager.registerAction(
    'objective',
    ({ simulation, memory }, params) => {
      const goal = String(params.goal)
      if (!file.goals.some((row) => row.id === goal)) throw Error('Unknown goal "' + goal + '".')
      setFlag(memory, 'goal.' + goal + '.open', params.status === 'open')
      setFlag(memory, 'goal.' + goal + '.done', params.status === 'done')
      setFlag(memory, 'goal.' + goal + '.closed', params.status === 'closed')
      hudEvent(simulation, 'goal.changed')
    },
    actions.objective,
  )
  manager.registerAction(
    'goals.complete',
    ({ simulation, memory }, params) => completeGoal(simulation, file, memory, params['id'] as string),
    actions['goals.complete'],
  )
}
