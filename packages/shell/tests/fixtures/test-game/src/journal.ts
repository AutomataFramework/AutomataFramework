import type { Simulation } from '@automataframework/core'
import { createRuleMemory, setFlag, notice, type RuleMemory } from '@automataframework/core'
import { showTip, type TipsFile } from '@automataframework/extensions/tips'
export function startJournal() {
  const memory = createRuleMemory()
  const log: [string, string][] = []
  if (!location.search.includes('empty')) {
    for (const flag of ['found.notes.a', 'found.notes.b', 'goal.done.done', 'goal.closed.closed'])
      setFlag(memory, flag, true)
    for (let index = 0; index < 299; index++) log.push(['stars', 'bridge'])
  }
  return { memory, talks: { open: {}, log: log.length ? [...log, ['', 'bread', true]] : [] } }
}
export function teachJump(simulation: Simulation, memory: RuleMemory, tick: number) {
  if (location.search.includes('empty')) return
  const file = simulation.content<TipsFile>('tips', 'lessons')
  showTip(simulation, file, memory, 'jump', { tick })
  showTip(simulation, file, memory, 'bread', { tick })
  notice(simulation, 'starCaught')
}
