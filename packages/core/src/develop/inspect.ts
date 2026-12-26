import type { Simulation, Json } from '../engine/types.ts'
import { listenToRules } from '../rules/manager.ts'
import { compareTick } from '../schedule/changes.ts'
import { runOf } from '../simulation/run.ts'
import { entitiesOf, snapshot } from '../snapshot/snapshot.ts'
import type { RuleTrace } from '../world/host.ts'

type Change = { tick: number; key: string; before: Json; after: Json }
export type Inspection = {
  entities(query?: { trait?: string }): readonly { entity: number; traits: Readonly<Record<string, Json>> }[]
  changes(since?: number): readonly Change[]
  rules(since?: number): readonly RuleTrace[]
}

export function inspectRun(simulation: Simulation, tick: () => number, recording: () => boolean) {
  const run = runOf(simulation)
  const changes: Change[] = []
  const rules: RuleTrace[] = []
  const stop = listenToRules(run.own, (trace) => {
    if (recording()) rules.push(trace)
  })
  const log = {
    add(key: string, before: unknown, after: unknown, at: number) {
      changes.push({ tick: at, key, before: (before ?? null) as Json, after: (after ?? null) as Json })
    },
    clear() {
      changes.length = 0
      rules.length = 0
    },
  }
  const inspect: Inspection = {
    entities(query) {
      const world = simulation.entities
      const ids = entitiesOf(world)
      return snapshot(world, simulation.plan.traits).flatMap((traits, index) =>
        query?.trait && !Object.hasOwn(traits, query.trait)
          ? []
          : [{ entity: ids[index]!, traits: traits as Record<string, Json> }],
      )
    },
    changes: (since = 0) => structuredClone(changes.filter((entry) => entry.tick >= since && entry.tick < tick())),
    rules: (since = 0) => structuredClone(rules.filter((entry) => entry.tick >= since && entry.tick < tick())),
  }
  return {
    inspect,
    stop,
    before: () =>
      compareTick(log, simulation.state, () => {
        run.saveShared(simulation.state)
        return run.savedGame()
      }),
    trim(first: number, last: number) {
      for (const list of [changes, rules]) {
        while (list.length && list[0]!.tick < first) list.shift()
        while (list.length && list.at(-1)!.tick >= last) list.pop()
      }
    },
  }
}
