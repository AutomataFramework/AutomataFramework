import {
  type Simulation,
  feedback,
  flagOf,
  setFlag,
  type Extension,
  type RuleManager,
  type RuleMemory,
} from '@automataframework/core'
import { z } from 'zod'
import { id } from '../lib/tab.ts'
import { check, tipsSchema, tipProblems, type TipChecks, type TipsFile, type Tip } from './tips-check.ts'
export { tipsSchema, tipProblems, type TipChecks, type TipsFile, type Tip } from './tips-check.ts'
const key = (file: TipsFile, tipId: string) => `tip.${file.id}.${tipId}`
export function showTip(
  simulation: Simulation,
  file: TipsFile,
  memory: RuleMemory,
  tipId: string,
  about: { tick: number; player?: number },
): boolean {
  const tip = file.tips.find((one) => one.id === tipId)
  if (!tip || flagOf(memory, key(file, tipId))) return false
  setFlag(memory, key(file, tipId), true)
  feedback(simulation, {
    type: 'tip',
    id: tipId,
    words: tip.words,
    at: about.tick,
    ...(tip.action && { action: tip.action }),
    ...(about.player !== undefined && { player: about.player }),
  })
  return true
}
export function seenTips(file: TipsFile, memory: RuleMemory): Tip[] {
  return file.tips.filter((tip) => flagOf(memory, key(file, tip.id)))
}
const show = z.strictObject({ tips: id, id })
export function registerTipActions<Subject>(
  manager: RuleManager<Subject>,
  files: readonly TipsFile[],
  about: Partial<TipChecks> = {},
): void {
  const [first] = tipProblems(files, about)
  if (first) throw new Error(first)
  manager.registerAction(
    'tips.show',
    (event, params) => {
      const file = files.find((one) => one.id === params.tips)
      if (file) showTip(event.simulation, file, event.memory, String(params.id), event)
    },
    show,
  )
}
export const tips: Extension = {
  name: 'tips',
  prefixes: ['tips.'],
  facts: ['tip.'],
  kinds: { tips: tipsSchema },
  actions: { 'tips.show': show },
  check,
}
