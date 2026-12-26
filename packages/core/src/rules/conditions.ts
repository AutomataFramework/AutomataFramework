import { subjectDistance } from '../game-actions/near.ts'
import type { RuleCondition, WrittenCondition } from '../rule-content/schema.ts'
import type { ConditionTrace } from '../world/host.ts'
import type { RuleEvent } from '../engine/types.ts'
import { flagOf, itemCountOf, qualityOf } from './memory.ts'
import type { WorldStateFile } from '../rule-content/world.ts'

type Quality = Extract<RuleCondition, { type: 'quality' }>
function compare(found: number | boolean, { is, value }: Quality | Omit<Quality, 'id'>) {
  if (is === '==') return found === value
  if (is === '!=') return found !== value
  if (typeof found !== 'number' || typeof value !== 'number') return false
  switch (is) {
    case '>=':
      return found >= value
    case '>':
      return found > value
    case '<=':
      return found <= value
    case '<':
      return found < value
  }
}

export function evaluate<Subject>(
  event: RuleEvent<Subject>,
  qualities: ReadonlyMap<string, WorldStateFile['qualities'][number]>,
  custom: (name: string, event: RuleEvent<Subject>, params: Record<string, unknown>) => boolean,
  complete = true,
) {
  const { memory } = event
  function trace(test: WrittenCondition): ConditionTrace {
    const id = test.id ?? ''
    switch (test.type) {
      case 'all':
      case 'any': {
        if (!complete) {
          const passes = (part: WrittenCondition) => trace(part).passed
          return { id, passed: test.type === 'all' ? test.of.every(passes) : test.of.some(passes) }
        }
        const of = test.of.map(trace)
        const passed = test.type === 'all' ? of.every((one) => one.passed) : of.some((one) => one.passed)
        return { id, of, passed }
      }
      case 'near': {
        const found = event.view && subjectDistance(event.view, test.who, test.target, event.player)
        return { id, passed: found !== undefined && found <= test.within, found: found ?? null, needed: test.within }
      }
      case 'custom': {
        const passed = custom(test.name, event, test.params ?? {})
        return { id, passed, found: passed, needed: true }
      }
      case 'flag': {
        const found = flagOf(memory, test.name)
        return { id, passed: found === test.value, found, needed: test.value }
      }
      case 'item': {
        const found = itemCountOf(memory, test.name)
        const passed = found >= (test.atLeast ?? 0) && found <= (test.atMost ?? Infinity)
        return {
          id,
          passed,
          found,
          needed: {
            ...(test.atLeast !== undefined && { atLeast: test.atLeast }),
            ...(test.atMost !== undefined && { atMost: test.atMost }),
          },
        }
      }
      case 'quality': {
        const found = qualityOf(memory, test.name)
        return { id, passed: compare(found, test), found, needed: test.value }
      }
      case 'named': {
        const quality = qualities.get(test.name)
        const found = qualityOf(memory, test.name)
        const range =
          quality?.type === 'number' && typeof found === 'number' && quality.names?.findLast((row) => row.from <= found)
        return { id, passed: !!range && range.id === test.is, found, needed: test.is }
      }
    }
  }
  return trace
}
