import { findSubject } from '../subjects/find.ts'
import type { RuleEvent, Simulation, Subject as Actor } from '../engine/types.ts'
import type { TriggerFilter } from '../rule-content/schema.ts'
/**
 * Tests an event against trigger criteria.
 * @param event - Event to inspect.
 * @param filter - Criteria for a match.
 */
export function matchesFilter<Subject>(
  event: RuleEvent<Subject> & { simulation: Simulation },
  filter: TriggerFilter = {},
) {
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
      : player !== undefined
        ? 'player'
        : undefined)
  return (
    (!filter.effector || filter.effector === params?.effector) &&
    same(filter.who, actor) &&
    same(filter.target, params?.target ?? params?.entity)
  )
}
