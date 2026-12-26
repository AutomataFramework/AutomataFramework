import type { DialogueFile } from './schema.ts'
type Step = {
  type: string
  card?: string | undefined
  talk?: string | undefined
  sequence?: string
  steps?: Step[]
  then?: unknown
  else?: Step[] | undefined
  skippable?: boolean | undefined
  lanes?: { steps: Step[] }[]
  until?: unknown
  maxTicks?: number | undefined
}
type Flow = { id: string; skippable?: boolean | undefined; steps: Step[] }

export function skippableTalks(files: Flow[], dialogues: readonly DialogueFile[], warn?: (message: string) => void) {
  const found = new Set<string>()
  function walk(steps: Step[], skip: boolean, stack: string[]) {
    for (const step of steps) {
      if (step.skippable === false && !(step.type === 'parallel' && (step.until || step.maxTicks))) continue
      const canFinish = skip || !!step.skippable || !!step.until || !!step.maxTicks
      if (step.type === 'say' && step.talk && step.card && canFinish) {
        found.add(step.talk)
        const cards = dialogues.find((file) => file.id === step.talk)?.cards
        const visited = new Set<string>()
        let current = cards?.find((card) => card.id === step.card)
        while (current && !visited.has(current.id)) {
          visited.add(current.id)
          if (current.lines.some((line) => line.choices)) {
            warn?.(
              'Skipping "' +
                stack[0] +
                '" can leave a choice unanswered in "' +
                step.talk +
                '", card "' +
                current.id +
                '". Protect the talk with skippable: false.',
            )
            break
          }
          const next = current.goto
          current = cards?.find((card) => card.id === next)
        }
      }
      if (step.type === 'if') {
        walk(step.then as Step[], canFinish, stack)
        walk(step.else ?? [], canFinish, stack)
      }
      if (step.steps) walk(step.steps, canFinish, stack)
      for (const lane of step.lanes ?? []) walk(lane.steps, canFinish, stack)
      if (step.sequence && !stack.includes(step.sequence) && stack.length <= 4) {
        const child = files.find((file) => file.id === step.sequence)
        if (child) walk(child.steps, canFinish, [...stack, child.id])
      }
    }
  }
  for (const file of files) walk(file.steps, !!file.skippable, [file.id])
  return found
}
