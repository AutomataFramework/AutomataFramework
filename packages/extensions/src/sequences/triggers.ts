import { matchesFilter, type RuleEvent, type RuleManager } from '@automataframework/core'
export type { TriggerFilter } from '@automataframework/core'
import type { Library, Sequences } from '../sequence-flow/paths.ts'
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
          if (matchesFilter(options, trigger.filter) && manager.test(event.memory, trigger.when ?? [], options))
            manager.run(event.simulation, event.memory, trigger.then, options)
        }
      })
    }
}
