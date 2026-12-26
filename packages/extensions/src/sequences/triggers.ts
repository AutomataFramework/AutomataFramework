import {
  findSubject,
  type RuleManager,
  type RuleEvent,
  type Simulation,
  type Subject as Actor,
} from '@automataframework/core'
import type { Library, Sequences } from '../sequence-flow/paths.ts'
type TriggerFilter = { who?: string | undefined; target?: string | undefined; effector?: string | undefined }
export type { TriggerFilter }
function matches<Subject>(event: RuleEvent<Subject> & { simulation: Simulation }, filter: TriggerFilter = {}) {
  const { player, simulation, params } = event
  function same(name: string | undefined, actual: unknown) {
    if (!name) return true
    if (typeof actual !== 'string' && typeof actual !== 'number') return false
    const wanted = findSubject(simulation, name, player)
    return !!wanted && wanted.key === findSubject(simulation, actual as Actor, player)?.key
  }
  const actor =
    params?.subject ??
    (typeof event.subject === 'string' || typeof event.subject === 'number'
      ? event.subject
      : player === undefined
        ? undefined
        : 'player')
  return (
    (!filter.effector || filter.effector === params?.effector) &&
    same(filter.who, actor) &&
    same(filter.target, params?.target ?? params?.entity)
  )
}
export function registerTriggers<Subject>(
  manager: RuleManager<Subject>,
  files: Library,
  read: (event: RuleEvent<Subject>) => Sequences,
) {
  for (const file of files.values())
    for (const trigger of file.triggers ?? []) {
      manager.onTrigger(trigger.event, (event) => {
        for (const run of read(event).runs.slice()) {
          if (
            run.file !== file.id ||
            (run.player !== undefined && event.player !== undefined && run.player !== event.player)
          )
            continue
          const options = { ...event, view: event.simulation, ...(run.player !== undefined && { player: run.player }) }
          if (matches(options, trigger.filter) && manager.test(event.memory, trigger.when ?? [], options))
            manager.run(event.simulation, event.memory, trigger.then, options)
        }
      })
    }
}
