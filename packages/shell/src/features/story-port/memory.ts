import type { RuleMemory } from '@automataframework/core'
export function ruleMemory(state: unknown, path = 'game.rules', player: number) {
  let value: unknown = state
  for (const key of path.replaceAll('{player}', String(player)).split('.')) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, key))
      throw new Error(`No rule memory at "${path}".`)
    value = (value as Record<string, unknown>)[key]
  }
  return value as RuleMemory
}
